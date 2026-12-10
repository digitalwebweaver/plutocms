/** 5E acceptance: audit viewer, CSV export, my activity, dashboard lists (FR-LT-007/010, FR-NOTIF-009). */
import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import { createDb } from '../../src/db';
import { auditLogs, ltTerms, members, notificationLog, users, type LtRole } from '../../src/db/schema';
import { seedBase } from '../../src/db/seed';
import { addDays, todayIn } from '../../src/lib/format';
import { getActor, type Actor } from '../../src/server/auth/actor';
import { ForbiddenError } from '../../src/server/rbac/require';
import { setSetting } from '../../src/server/settings';
import { audit } from '../../src/server/services/audit';
import {
  auditCsv,
  auditEntries,
  CSV_COLUMNS,
  failedEmails,
  myActivity,
  pastGrace,
} from '../../src/server/services/audit-log';
import { acceptInvite, createInvite } from '../../src/server/services/invites';
import { insertMember } from '../../src/server/services/members';

const db = createDb(inject('dbUrl'));
let chapterId = 0;
let admin: Actor;
const today = todayIn();

async function person(role?: LtRole) {
  const { userId, memberId } = await insertMember(db, {
    chapterId,
    name: `A ${randomUUID().slice(0, 5)}`,
    email: `aud-${randomUUID()}@test.local`,
    businessName: `Aud ${randomUUID().slice(0, 4)}`,
  });
  const { token } = await createInvite(db, { userId });
  await acceptInvite(db, token, 'mango river cycle tea');
  if (role) {
    await db
      .insert(ltTerms)
      .values({ chapterId, userId, role, startsOn: addDays(today, -1), endsOn: addDays(today, 30) });
    await db.update(users).set({ twoFactorEnabled: true }).where(eq(users.id, userId));
  }
  return { userId, memberId, actor: (await getActor(db, userId)) as Actor };
}

let president: Awaited<ReturnType<typeof person>>;
let vp: Awaited<ReturnType<typeof person>>;
let m1: Awaited<ReturnType<typeof person>>;
let m2: Awaited<ReturnType<typeof person>>;

beforeAll(async () => {
  ({ chapterId } = await seedBase(db, {
    chapterDomain: 'aud.lvbpluto.local',
    superAdminEmail: 'owner-aud@test.local',
  }));
  const [sa] = await db.select({ id: users.id }).from(users).where(eq(users.email, 'owner-aud@test.local'));
  await db
    .update(users)
    .set({ twoFactorEnabled: true, status: 'active' })
    .where(eq(users.id, sa?.id ?? ''));
  admin = (await getActor(db, sa?.id ?? '')) as Actor;
  president = await person('president');
  vp = await person('vice_president');
  m1 = await person();
  m2 = await person();
  await audit(db, {
    chapterId,
    actorUserId: president.userId,
    action: 'member.updated',
    targetType: 'member',
    targetId: String(m1.memberId),
    before: { businessName: 'Old Name', city: 'Vadodara' },
    after: { businessName: 'New Name', city: 'Vadodara' },
  });
  await audit(db, {
    chapterId,
    actorUserId: president.userId,
    action: 'member.updated',
    targetType: 'member',
    targetId: String(m2.memberId),
    after: { city: 'Anand' },
  });
  await audit(db, {
    chapterId,
    actorUserId: m1.userId,
    action: 'auth.login',
    targetType: 'device',
    targetId: 'abc',
  });
});
afterAll(async () => {
  await setSetting(db, admin, 'membership', 'autoHideAfterGrace', false);
});

describe('audit log viewer', () => {
  it('filter by member returns only that member’s entries, with the changed fields', async () => {
    const res = await auditEntries(db, vp.actor, { member: String(m1.memberId) });
    const actions = res.entries.map((e) => e.action);
    expect(actions).toContain('member.updated');
    expect(actions).toContain('auth.login'); // done by the member
    for (const e of res.entries)
      expect(
        (e.targetType === 'member' && e.targetId === String(m1.memberId)) ||
          (e.targetType === 'user' && e.targetId === m1.userId) ||
          e.actorId === m1.userId,
      ).toBe(true);
    const upd = res.entries.find((e) => e.action === 'member.updated');
    expect(upd?.changes).toEqual([{ field: 'businessName', before: 'Old Name', after: 'New Name' }]);
  });

  it('filters by action group and date', async () => {
    const auth = await auditEntries(db, vp.actor, { group: 'auth' });
    expect(auth.entries.every((e) => e.action.startsWith('auth.') || e.action.startsWith('session.'))).toBe(
      true,
    );
    const future = await auditEntries(db, vp.actor, { from: addDays(today, 1) });
    expect(future.entries).toEqual([]);
  });

  it('members cannot read the log; they see only their own activity', async () => {
    await expect(auditEntries(db, m1.actor, {})).rejects.toBeInstanceOf(ForbiddenError);
    const mine = await myActivity(db, m2.actor);
    expect(mine.map((e) => e.action)).toContain('member.updated');
    expect(mine.some((e) => e.targetId === String(m1.memberId))).toBe(false);
  });

  it('CSV: VP refused; President gets the expected columns and the export is audited', async () => {
    await expect(auditCsv(db, vp.actor, {})).rejects.toBeInstanceOf(ForbiddenError);
    const csv = await auditCsv(db, president.actor, { member: String(m1.memberId) });
    const lines = csv.replace(/^﻿/, '').trim().split('\r\n');
    expect(lines[0]).toBe(CSV_COLUMNS.map((c) => `"${c}"`).join(','));
    expect(csv).toContain('businessName: Old Name → New Name');
    const [log] = await db.select().from(auditLogs).where(eq(auditLogs.action, 'audit.exported'));
    expect(log?.actorUserId).toBe(president.userId);
  });
});

describe('dashboard lists', () => {
  it('failed and bounced emails of this chapter, last 30 days', async () => {
    await db.insert(notificationLog).values([
      {
        type: 'enquiry',
        recipientUserId: m1.userId,
        toEmail: 'x@test.local',
        status: 'bounced',
        error: 'Mailbox does not exist',
      },
      { type: 'enquiry', recipientUserId: m1.userId, toEmail: 'x@test.local', status: 'sent' },
    ]);
    const f = await failedEmails(db, chapterId, today);
    expect(f.filter((e) => e.to === 'x@test.local')).toHaveLength(1);
    expect(f[0]).toMatchObject({ status: 'bounced', error: 'Mailbox does not exist' });
  });

  it('past grace (auto-hide off) lists active members past expiry + grace; nothing when auto-hide is on', async () => {
    await db
      .update(members)
      .set({ expiresOn: addDays(today, -40) })
      .where(eq(members.id, m2.memberId));
    await db
      .update(members)
      .set({ expiresOn: addDays(today, -5) })
      .where(eq(members.id, m1.memberId));
    const ids = (await pastGrace(db, chapterId, today)).map((m) => m.id);
    expect(ids).toContain(m2.memberId);
    expect(ids).not.toContain(m1.memberId); // still within the 15-day grace
    await setSetting(db, admin, 'membership', 'autoHideAfterGrace', true);
    expect(await pastGrace(db, chapterId, today)).toEqual([]);
  });
});

describe('database clock', () => {
  it('CURRENT_TIMESTAMP defaults are stored in UTC (driver and session agree)', async () => {
    await db.insert(auditLogs).values({ chapterId, action: 'clock.check' });
    const [row] = await db.select().from(auditLogs).where(eq(auditLogs.action, 'clock.check'));
    expect(Math.abs((row?.createdAt.getTime() ?? 0) - Date.now())).toBeLessThan(60_000);
  });
});
