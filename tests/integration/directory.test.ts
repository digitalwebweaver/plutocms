/** 5B acceptance: directory roster and search show public members only (FR-CHAP-003/007, FR-MSHIP-009). */
import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import { createDb } from '../../src/db';
import { members, profiles, users } from '../../src/db/schema';
import { seedBase } from '../../src/db/seed';
import { addDays, todayIn } from '../../src/lib/format';
import { getActor, type Actor } from '../../src/server/auth/actor';
import { setSetting } from '../../src/server/settings';
import { publicRoster } from '../../src/server/services/chapter-home';
import { searchMembers } from '../../src/server/services/directory';
import { insertMember } from '../../src/server/services/members';

const db = createDb(inject('dbUrl'));
let chapterId = 0;
let admin: Actor;

async function member(business: string, tagline: string, patch: Partial<typeof members.$inferInsert> = {}) {
  const { memberId } = await insertMember(db, {
    chapterId,
    name: `D ${randomUUID().slice(0, 5)}`,
    email: `dir-${randomUUID()}@test.local`,
    businessName: business,
  });
  await db
    .update(members)
    .set({ publishedAt: new Date(), status: 'active', ...patch })
    .where(eq(members.id, memberId));
  await db.insert(profiles).values({ memberId, state: 'published', tagline });
  return memberId;
}

beforeAll(async () => {
  ({ chapterId } = await seedBase(db, {
    chapterDomain: 'dir.lvbpluto.local',
    superAdminEmail: 'owner-dir@test.local',
  }));
  const [sa] = await db.select({ id: users.id }).from(users).where(eq(users.email, 'owner-dir@test.local'));
  await db
    .update(users)
    .set({ twoFactorEnabled: true, status: 'active' })
    .where(eq(users.id, sa?.id ?? ''));
  admin = (await getActor(db, sa?.id ?? '')) as Actor;
});
afterAll(async () => {
  await setSetting(db, admin, 'membership', 'autoHideAfterGrace', false);
});

describe('directory', () => {
  it('lists published, visible members and searches taglines; hidden members never match', async () => {
    const shown = await member('Kitchen Studio', 'Modular kitchens and wardrobes');
    const suspended = await member('Kitchen Hub', 'Modular kitchens', { status: 'suspended' });
    const draft = await member('Kitchen Draft', 'Modular kitchens', { publishedAt: null });
    const lapsed = await member('Kitchen Lapsed', 'Modular kitchens', {
      expiresOn: addDays(todayIn(), -400),
    });

    let ids = (await publicRoster(db, chapterId)).map((m) => m.id);
    expect(ids).toEqual(expect.arrayContaining([shown, lapsed]));
    expect(ids).not.toContain(suspended);
    expect(ids).not.toContain(draft);

    await setSetting(db, admin, 'membership', 'autoHideAfterGrace', true);
    ids = (await publicRoster(db, chapterId)).map((m) => m.id);
    expect(ids).not.toContain(lapsed); // FR-MSHIP-009: same rule as the member page

    expect(await searchMembers(db, chapterId, 'modular wardrobes', ids)).toEqual([shown]);
    expect(await searchMembers(db, chapterId, 'kitchen', ids)).toEqual([shown]);
    expect(await searchMembers(db, chapterId, '%', ids)).toEqual([]); // LIKE wildcards are literal
  });
});
