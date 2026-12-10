/** 5D acceptance: insights totals, rollup, and who sees what (FR-APP-012, FR-LT-006). */
import { randomUUID } from 'node:crypto';
import { and, eq, inArray } from 'drizzle-orm';
import { beforeAll, describe, expect, inject, it } from 'vitest';
import { createDb } from '../../src/db';
import { enquiries, ltTerms, members, pageEventDaily, pageEvents, users } from '../../src/db/schema';
import { seedBase } from '../../src/db/seed';
import { addDays, todayIn } from '../../src/lib/format';
import { getActor, type Actor } from '../../src/server/auth/actor';
import { ForbiddenError } from '../../src/server/rbac/require';
import { acceptInvite, createInvite } from '../../src/server/services/invites';
import { chapterAnalytics, memberInsights, rollupAnalytics } from '../../src/server/services/insights';
import { insertMember } from '../../src/server/services/members';

const db = createDb(inject('dbUrl'));
let chapterId = 0;
const today = todayIn();
const at = (daysAgo: number, hourIst = 12) =>
  new Date(`${addDays(today, -daysAgo)}T${String(hourIst).padStart(2, '0')}:00:00+05:30`);

async function person(opts: { lt?: boolean; completeness?: number; published?: boolean } = {}) {
  const { userId, memberId } = await insertMember(db, {
    chapterId,
    name: `I ${randomUUID().slice(0, 5)}`,
    email: `ins-${randomUUID()}@test.local`,
    businessName: `Biz ${randomUUID().slice(0, 4)}`,
  });
  const { token } = await createInvite(db, { userId });
  await acceptInvite(db, token, 'mango river cycle tea');
  await db
    .update(members)
    .set({ completeness: opts.completeness ?? 50, publishedAt: opts.published === false ? null : new Date() })
    .where(eq(members.id, memberId));
  if (opts.lt) {
    await db.insert(ltTerms).values({
      chapterId,
      userId,
      role: 'treasurer',
      startsOn: addDays(today, -1),
      endsOn: addDays(today, 30),
    });
    await db.update(users).set({ twoFactorEnabled: true }).where(eq(users.id, userId));
  }
  return { memberId, actor: (await getActor(db, userId)) as Actor };
}

const ev = (
  memberId: number,
  type: (typeof pageEvents.$inferInsert)['type'],
  daysAgo: number,
  visitor: string,
  ref: string | null = null,
) => ({
  memberId,
  type,
  createdAt: at(daysAgo),
  visitorHash: `${visitor}-${addDays(today, -daysAgo)}`,
  referrerCategory: type === 'view' ? (ref ?? 'direct') : null,
});

let a: Awaited<ReturnType<typeof person>>;
let b: Awaited<ReturnType<typeof person>>;
let lt: Awaited<ReturnType<typeof person>>;

beforeAll(async () => {
  ({ chapterId } = await seedBase(db, {
    chapterDomain: 'ins.lvbpluto.local',
    superAdminEmail: 'owner-ins@test.local',
  }));
  a = await person({ completeness: 100 });
  b = await person({ completeness: 40, published: false });
  lt = await person({ lt: true, completeness: 80 });
  await db.insert(pageEvents).values([
    // a: 4 views (2 visitors today, 1 visitor 3 days ago twice), 20 days ago 1 view, 100 days ago 1 view
    ev(a.memberId, 'view', 0, 'v1', 'search'),
    ev(a.memberId, 'view', 0, 'v2', 'social'),
    ev(a.memberId, 'view', 3, 'v1', 'search'),
    ev(a.memberId, 'view', 3, 'v1', 'search'),
    ev(a.memberId, 'whatsapp', 0, 'v1'),
    ev(a.memberId, 'call', 3, 'v1'),
    ev(a.memberId, 'view', 20, 'v3'),
    ev(a.memberId, 'view', 100, 'v4'),
    ev(lt.memberId, 'view', 1, 'v9'),
  ]);
  await db
    .insert(enquiries)
    .values({ chapterId, memberId: a.memberId, kind: 'member', name: 'E', phone: '+919800000000' });
});

describe('insights', () => {
  it('member totals per window match the seeded events', async () => {
    const w7 = await memberInsights(db, a.actor, a.memberId, 7, today);
    expect(w7.totals).toMatchObject({ view: 4, whatsapp: 1, call: 1, share: 0 });
    expect(w7.visitors).toBe(3); // v1 today, v2 today, v1 three days ago (daily hash)
    expect(w7.referrers).toEqual([
      { category: 'search', views: 3 },
      { category: 'social', views: 1 },
    ]);
    expect((await memberInsights(db, a.actor, a.memberId, 30, today)).totals.view).toBe(5);
    expect((await memberInsights(db, a.actor, a.memberId, 90, today)).totals.view).toBe(5);
  });

  it('members see only their own; the LT sees any member and the chapter', async () => {
    await expect(memberInsights(db, a.actor, b.memberId, 7, today)).rejects.toBeInstanceOf(ForbiddenError);
    await expect(chapterAnalytics(db, a.actor, 7, today)).rejects.toBeInstanceOf(ForbiddenError);
    expect((await memberInsights(db, lt.actor, a.memberId, 7, today)).totals.view).toBe(4);

    const c = await chapterAnalytics(db, lt.actor, 30, today);
    expect(c.totals.view).toBe(6);
    expect(c.enquiries).toBe(1);
    expect(c.topPages.map((p) => [p.id, p.views])).toEqual([
      [a.memberId, 5],
      [lt.memberId, 1],
    ]);
    expect(c.leaderboard.map((m) => m.id)).toEqual([a.memberId, lt.memberId, b.memberId]);
    expect(c.needsWork.map((m) => m.id).sort()).toEqual([b.memberId, lt.memberId].sort());
  });

  it('rollup writes daily counts (idempotent) and purges raw events older than 90 days', async () => {
    const r1 = await rollupAnalytics(db, today);
    await rollupAnalytics(db, today);
    expect(r1.purged).toBe(1);
    const rows = await db
      .select({
        day: pageEventDaily.day,
        type: pageEventDaily.type,
        count: pageEventDaily.count,
        uniques: pageEventDaily.uniques,
      })
      .from(pageEventDaily)
      .where(and(eq(pageEventDaily.memberId, a.memberId), inArray(pageEventDaily.type, ['view', 'call'])));
    // Today is still filling up, so only completed days within the last 7 are rolled up.
    expect(rows).toEqual(
      expect.arrayContaining([
        { day: addDays(today, -3), type: 'view', count: 2, uniques: 1 },
        { day: addDays(today, -3), type: 'call', count: 1, uniques: 1 },
      ]),
    );
    expect(rows.some((r) => r.day === today)).toBe(false);
  });
});
