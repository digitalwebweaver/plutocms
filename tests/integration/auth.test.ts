import { and, eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createDb } from '../../src/db';
import { accounts, ltTerms, users } from '../../src/db/schema';
import { seedTest } from '../../src/db/seed';
import { addDays, todayIn } from '../../src/lib/format';
import { getActor, roleHome } from '../../src/server/auth/actor';
import { verifyPassword } from '../../src/server/auth/password';
import { findChapterForHost } from '../../src/server/services/chapters';
import { FIXTURE_PASSWORD, fixtureUsers } from '../fixtures/users';
import { inject } from 'vitest';

const db = createDb(inject('dbUrl'));
const opts = {
  chapterDomain: 'auth.lvbpluto.local',
  superAdminEmail: 'owner-auth@test.local',
  authSecret: process.env.BETTER_AUTH_SECRET,
};
let chapterId = 0;

const userId = async (email: string) => {
  const [u] = await db
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.chapterId, chapterId), eq(users.email, email)));
  if (!u) throw new Error(`missing ${email}`);
  return u.id;
};

beforeAll(async () => {
  ({ chapterId } = await seedTest(db, opts, fixtureUsers));
});
afterAll(() => db.$client.end());

describe('actor resolution (1A, ROLE-001/002)', () => {
  it('resolves Super Admin, President and Member to their dashboards', async () => {
    const admin = await getActor(db, await userId('admin@test.local'));
    const president = await getActor(db, await userId('president@test.local'));
    const member = await getActor(db, await userId('member.published@test.local'));
    expect(admin && roleHome(admin)).toBe('/admin');
    expect(president && roleHome(president)).toBe('/lt');
    expect(president?.ltRoles).toEqual(['president']);
    expect(president?.memberId).toBeTypeOf('number');
    expect(member && roleHome(member)).toBe('/app');
    expect(member?.ltRoles).toEqual([]);
  });

  it('drops LT access the day after the term ends (Asia/Kolkata)', async () => {
    const id = await userId('vp@test.local');
    const today = todayIn();
    await db
      .update(ltTerms)
      .set({ endsOn: addDays(today, -1) })
      .where(eq(ltTerms.userId, id));
    const actor = await getActor(db, id, today);
    expect(actor?.ltRoles).toEqual([]);
    expect(actor && roleHome(actor)).toBe('/app'); // still a member
    // ...and the last day of the term still counts
    await db.update(ltTerms).set({ endsOn: today }).where(eq(ltTerms.userId, id));
    expect((await getActor(db, id, today))?.ltRoles).toEqual(['vice_president']);
  });

  it('treats suspended users as logged out', async () => {
    expect(await getActor(db, await userId('member.suspended@test.local'))).toBeNull();
  });
});

describe('credentials (FR-AUTH-001)', () => {
  it('stores Argon2id hashes that verify only the right password', async () => {
    const [acc] = await db
      .select({ password: accounts.password })
      .from(accounts)
      .where(
        and(eq(accounts.userId, await userId('president@test.local')), eq(accounts.providerId, 'credential')),
      );
    expect(acc?.password).toMatch(/^\$argon2id\$v=19\$m=19456,t=2,p=1\$/);
    expect(await verifyPassword(acc?.password ?? '', FIXTURE_PASSWORD)).toBe(true);
    expect(await verifyPassword(acc?.password ?? '', 'wrong-password')).toBe(false);
  });
});

describe('chapter resolution (plan/04)', () => {
  it('matches the request host, ignoring port and case', async () => {
    expect((await findChapterForHost(db, 'AUTH.lvbpluto.local:443')).id).toBe(chapterId);
  });
  it('falls back to the first chapter for unknown hosts (localhost, LAN IP)', async () => {
    expect((await findChapterForHost(db, '192.168.1.20:3005')).id).toBeTypeOf('number');
  });
});
