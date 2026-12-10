/** 5C acceptance: visitor and join requests (FR-CHAP-006, FR-LT-004, FR-NOTIF-005). */
import { randomUUID } from 'node:crypto';
import { and, eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import { createDb } from '../../src/db';
import { auditLogs, enquiries, ltTerms, notificationLog, users } from '../../src/db/schema';
import { seedBase } from '../../src/db/seed';
import { addDays, todayIn } from '../../src/lib/format';
import { getActor, type Actor } from '../../src/server/auth/actor';
import { ForbiddenError } from '../../src/server/rbac/require';
import { setSetting } from '../../src/server/settings';
import { submitVisit } from '../../src/server/services/enquiries';
import { acceptInvite, createInvite } from '../../src/server/services/invites';
import { insertMember } from '../../src/server/services/members';
import { getVisitor, listVisitors, updateVisitor, VisitorError } from '../../src/server/services/visitors';

const db = createDb(inject('dbUrl'));
let chapterId = 0;
let admin: Actor;
let president: Actor;
let secretary: Actor;
let member: Actor;
const ip = () => `10.77.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}`;
const phone = () => `98${String(Math.floor(Math.random() * 1e8)).padStart(8, '0')}`;

async function person(role?: 'president' | 'secretary') {
  const { userId } = await insertMember(db, {
    chapterId,
    name: `V ${randomUUID().slice(0, 5)}`,
    email: `vis-${randomUUID()}@test.local`,
    businessName: 'V Co',
  });
  const { token } = await createInvite(db, { userId });
  await acceptInvite(db, token, 'mango river cycle tea');
  if (role) {
    await db
      .insert(ltTerms)
      .values({ chapterId, userId, role, startsOn: addDays(todayIn(), -1), endsOn: addDays(todayIn(), 30) });
    await db.update(users).set({ twoFactorEnabled: true }).where(eq(users.id, userId));
  }
  return (await getActor(db, userId)) as Actor;
}

beforeAll(async () => {
  ({ chapterId } = await seedBase(db, {
    chapterDomain: 'vis.lvbpluto.local',
    superAdminEmail: 'owner-vis@test.local',
  }));
  const [sa] = await db.select({ id: users.id }).from(users).where(eq(users.email, 'owner-vis@test.local'));
  await db
    .update(users)
    .set({ twoFactorEnabled: true, status: 'active' })
    .where(eq(users.id, sa?.id ?? ''));
  admin = (await getActor(db, sa?.id ?? '')) as Actor;
  president = await person('president');
  secretary = await person('secretary');
  member = await person();
});
afterAll(async () => {
  await setSetting(db, admin, 'notifications', 'ltRecipients', []);
});

describe('visitor requests', () => {
  it('a visit request is saved and every current LT person is emailed', async () => {
    const res = await submitVisit(
      db,
      {
        kind: 'visit',
        name: 'Priya Guest',
        phone: phone(),
        business: 'Priya Bakes',
        startedAt: Date.now() - 10_000,
      },
      { ip: ip(), chapterId },
    );
    expect(res.status).toBe('created');
    const id = res.status === 'created' ? res.id : 0;
    const [row] = await db.select().from(enquiries).where(eq(enquiries.id, id));
    expect(row).toMatchObject({ kind: 'visit', memberId: null, status: 'new', service: 'Priya Bakes' });
    const logs = await db
      .select({
        userId: notificationLog.recipientUserId,
        status: notificationLog.status,
        key: notificationLog.dedupeKey,
      })
      .from(notificationLog)
      .where(eq(notificationLog.type, 'visitor_enquiry'));
    const mine = logs.filter((l) => l.key?.startsWith(`visitor:${id}:`));
    expect(mine.map((l) => l.userId).sort()).toEqual([president.userId, secretary.userId].sort());
    expect(mine.every((l) => l.status === 'queued')).toBe(true);
  });

  it('configured recipients replace the LT; plain addresses are emailed without an account', async () => {
    await setSetting(db, admin, 'notifications', 'ltRecipients', ['chapter-inbox@example.com']);
    const res = await submitVisit(
      db,
      {
        kind: 'join',
        name: 'Raj Join',
        phone: phone(),
        message: 'Solar installer',
        startedAt: Date.now() - 10_000,
      },
      { ip: ip(), chapterId },
    );
    const id = res.status === 'created' ? res.id : 0;
    const mine = (
      await db
        .select({
          to: notificationLog.toEmail,
          userId: notificationLog.recipientUserId,
          key: notificationLog.dedupeKey,
        })
        .from(notificationLog)
        .where(eq(notificationLog.type, 'visitor_enquiry'))
    ).filter((l) => l.key?.startsWith(`visitor:${id}:`));
    expect(mine).toEqual([
      { to: 'chapter-inbox@example.com', userId: null, key: `visitor:${id}:chapter-inbox@example.com` },
    ]);
    expect((await db.select().from(enquiries).where(eq(enquiries.id, id)))[0]?.message).toBe(
      'Solar installer',
    );
  });

  it('LT assigns to the Secretary and changes status (audited); members are refused', async () => {
    const res = await submitVisit(
      db,
      { kind: 'visit', name: 'Assign Me', phone: phone(), startedAt: Date.now() - 10_000 },
      { ip: ip(), chapterId },
    );
    const id = res.status === 'created' ? res.id : 0;
    await updateVisitor(db, president, id, {
      status: 'contacted',
      assignedTo: secretary.userId,
      notes: 'Called, coming Thursday',
    });
    const list = await listVisitors(db, president);
    expect(list.find((r) => r.id === id)).toMatchObject({ status: 'contacted', assignee: secretary.name });
    const [log] = await db
      .select({ before: auditLogs.before, after: auditLogs.after })
      .from(auditLogs)
      .where(and(eq(auditLogs.action, 'visitor.updated'), eq(auditLogs.targetId, String(id))));
    expect(log?.after).toMatchObject({ status: 'contacted', assignedTo: secretary.userId });
    expect(log?.before).toMatchObject({ status: 'new', assignedTo: null });

    await expect(
      updateVisitor(db, president, id, { status: 'visited', assignedTo: member.userId }),
    ).rejects.toBeInstanceOf(VisitorError);
    await expect(listVisitors(db, member)).rejects.toBeInstanceOf(ForbiddenError);
    await expect(getVisitor(db, member, id)).rejects.toBeInstanceOf(ForbiddenError);
  });
});
