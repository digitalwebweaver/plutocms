/** 4C acceptance: expiry reminders (FR-MSHIP-008, FR-NOTIF-004) and grace period (FR-MSHIP-009). */
import { randomUUID } from 'node:crypto';
import { and, eq, inArray, like } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import { createDb } from '../../src/db';
import { chapters, ltTerms, members, notificationLog, users } from '../../src/db/schema';
import { seedBase } from '../../src/db/seed';
import { closeQueues } from '../../src/jobs/queues';
import { addDays } from '../../src/lib/format';
import { getActor, type Actor } from '../../src/server/auth/actor';
import { setSetting } from '../../src/server/settings';
import { insertMember } from '../../src/server/services/members';
import { buildEmail } from '../../src/server/services/notifications';
import { publicMember } from '../../src/server/services/public-member';
import { hiddenAfterGrace, sendExpiryReminders } from '../../src/server/services/reminders';

const db = createDb(inject('dbUrl'));
// Its own chapter, so other tests' members never fall into this chapter's reminder window.
let chapterId = 0;
let admin: Actor;
const TODAY = '2027-03-01';

async function person(expiresIn: number | null, status: 'active' | 'suspended' = 'active') {
  const { userId, memberId } = await insertMember(db, {
    chapterId,
    name: `Rem ${randomUUID().slice(0, 4)}`,
    email: `rem-${randomUUID()}@test.local`,
    businessName: 'Rem Co',
  });
  await db.update(users).set({ status: 'active' }).where(eq(users.id, userId));
  await db
    .update(members)
    .set({
      status,
      publishedAt: new Date(),
      expiresOn: expiresIn === null ? null : addDays(TODAY, expiresIn),
    })
    .where(eq(members.id, memberId));
  return { userId, memberId };
}
const logsFor = (userIds: string[]) =>
  db.select().from(notificationLog).where(inArray(notificationLog.recipientUserId, userIds));
const clear = async () => {
  // Members from earlier tests in this file would be due again: park them outside the window.
  await db.update(members).set({ expiresOn: '2030-01-01' }).where(eq(members.chapterId, chapterId));
};

beforeAll(async () => {
  ({ chapterId } = await seedBase(db, {
    chapterDomain: `rem-${randomUUID().slice(0, 6)}.lvbpluto.local`,
    superAdminEmail: `owner-rem-${randomUUID().slice(0, 4)}@test.local`,
  }));
  const [c] = await db.select({ id: chapters.id }).from(chapters).where(eq(chapters.id, chapterId));
  expect(c).toBeDefined();
  const [sa] = await db
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.chapterId, chapterId), like(users.email, 'owner-rem-%')));
  await db
    .update(users)
    .set({ twoFactorEnabled: true, status: 'active' })
    .where(eq(users.id, sa?.id ?? ''));
  admin = (await getActor(db, sa?.id ?? '')) as Actor;
});
afterAll(async () => {
  await closeQueues();
  await db.$client.end();
});

describe('reminders', () => {
  it('expiry − 30 → one email to the member + one summary per LT holder; same day again → nothing', async () => {
    await clear();
    const m = await person(30);
    const treasurer = await person(null);
    await db.insert(ltTerms).values({
      chapterId,
      userId: treasurer.userId,
      role: 'treasurer',
      startsOn: addDays(TODAY, -10),
      endsOn: addDays(TODAY, 100),
    });

    const first = await sendExpiryReminders(db, chapterId, TODAY);
    expect(first).toMatchObject({ members: 1, lt: 1, already: 0 });
    const memberLogs = await logsFor([m.userId]);
    expect(memberLogs.map((l) => [l.type, l.status])).toEqual([['expiry_30', 'queued']]);
    expect((await logsFor([treasurer.userId])).map((l) => l.type)).toEqual(['expiry_lt']);

    const again = await sendExpiryReminders(db, chapterId, TODAY);
    expect(again).toMatchObject({ members: 0, lt: 0, already: 1 });
    expect(await logsFor([m.userId])).toHaveLength(1);
  });

  it('renewal re-plans: a new expiry date gets its own reminders; 7 days is urgent; day 0 too', async () => {
    await clear();
    const m = await person(30);
    await sendExpiryReminders(db, chapterId, TODAY);
    // LT changes the date after the 30-day email.
    await db
      .update(members)
      .set({ expiresOn: addDays(TODAY, 7) })
      .where(eq(members.id, m.memberId));
    await sendExpiryReminders(db, chapterId, TODAY);
    await db.update(members).set({ expiresOn: TODAY }).where(eq(members.id, m.memberId));
    await sendExpiryReminders(db, chapterId, TODAY);
    const logs = await logsFor([m.userId]);
    expect(logs.map((l) => l.type)).toEqual(['expiry_30', 'expiry_7', 'expiry_0']);
    expect(logs.map((l) => l.dedupeKey)).toEqual([
      `expiry:${m.memberId}:${addDays(TODAY, 30)}:30`,
      `expiry:${m.memberId}:${addDays(TODAY, 7)}:7`,
      `expiry:${m.memberId}:${TODAY}:0`,
    ]);
    const mail = await buildEmail(db, {
      logId: 0,
      type: 'expiry_7',
      to: 'x@test.local',
      chapterId,
      data: {
        name: 'Riya',
        expiresOn: '8 Mar 2027',
        daysLeft: 7,
        contact: 'Asha, Treasurer',
        urgent: true,
        appUrl: 'http://x/app',
      },
    });
    expect(mail.subject).toBe('Urgent: your membership expires in 7 days');
    expect(mail.html).toContain('Urgent');
    expect(mail.text).toContain('Asha, Treasurer');
  });

  it('a missed day is caught up (20 days left → the 30-day reminder, saying 20 days)', async () => {
    await clear();
    const m = await person(20);
    await sendExpiryReminders(db, chapterId, TODAY);
    const [log] = await logsFor([m.userId]);
    expect(log?.dedupeKey).toBe(`expiry:${m.memberId}:${addDays(TODAY, 20)}:30`);
  });

  it('suspended member → suppressed, no LT summary line', async () => {
    await clear();
    const m = await person(7, 'suspended');
    const res = await sendExpiryReminders(db, chapterId, TODAY);
    expect(res).toMatchObject({ suppressed: 1, members: 0 });
    expect((await logsFor([m.userId])).map((l) => l.status)).toEqual(['suppressed']);
  });
});

describe('grace period (FR-MSHIP-009)', () => {
  it('auto-hide on: hidden from day 16 after expiry (grace 15); off: stays live', async () => {
    await setSetting(db, admin, 'membership', 'autoHideAfterGrace', true);
    try {
      expect(await hiddenAfterGrace(db, chapterId, addDays(TODAY, -15), TODAY)).toBe(false);
      expect(await hiddenAfterGrace(db, chapterId, addDays(TODAY, -16), TODAY)).toBe(true);
      const m = await person(null);
      await db
        .update(members)
        .set({ expiresOn: addDays(new Date().toISOString().slice(0, 10), -16) })
        .where(eq(members.id, m.memberId));
      expect(await publicMember(db, m.memberId, chapterId)).toBeNull();
    } finally {
      await setSetting(db, admin, 'membership', 'autoHideAfterGrace', false);
    }
    expect(await hiddenAfterGrace(db, chapterId, addDays(TODAY, -40), TODAY)).toBe(false);
  });
});
