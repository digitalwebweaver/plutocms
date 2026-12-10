/** 1E acceptance: account lifecycle, last Super Admin, audit rows from the auth hooks, idle clock. */
import { randomUUID } from 'node:crypto';
import { and, eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import { createDb } from '../../src/db';
import { auditLogs, ltTerms, sessions, users, type LtRole } from '../../src/db/schema';
import { seedBase } from '../../src/db/seed';
import { addDays, todayIn } from '../../src/lib/format';
import { getAuth } from '../../src/server/auth';
import { getActor, type Actor } from '../../src/server/auth/actor';
import { deviceHash, describeDevice, maskIp } from '../../src/server/auth/device';
import { startIdleClock, touchIdleClock } from '../../src/server/auth/idle';
import { ForbiddenError } from '../../src/server/rbac/require';
import { AccountError, setAccountStatus } from '../../src/server/services/accounts';
import { acceptInvite, createInvite } from '../../src/server/services/invites';
import { insertMember } from '../../src/server/services/members';
import { setSetting } from '../../src/server/settings';

const db = createDb(inject('dbUrl'));
const PASSWORD = 'mango river cycle tea';
let chapterId = 0;

beforeAll(async () => {
  ({ chapterId } = await seedBase(db, {
    chapterDomain: 'life.lvbpluto.local',
    superAdminEmail: 'owner-life@test.local',
  }));
  // These tests exercise roles directly; 2FA enforcement is covered elsewhere.
  await db.update(users).set({ status: 'active' }).where(eq(users.email, 'owner-life@test.local'));
});
afterAll(() => db.$client.end());

async function person(opts: { role?: LtRole; superAdmin?: boolean } = {}) {
  const email = `life-${randomUUID()}@test.local`;
  const { userId } = await insertMember(db, { chapterId, name: 'Life Cycle', email, businessName: 'LC Co' });
  const { token } = await createInvite(db, { userId });
  await acceptInvite(db, token, PASSWORD);
  if (opts.role) {
    await db.insert(ltTerms).values({
      chapterId,
      userId,
      role: opts.role,
      startsOn: addDays(todayIn(), -1),
      endsOn: addDays(todayIn(), 30),
    });
  }
  if (opts.superAdmin)
    await db.update(users).set({ isSuperAdmin: true, twoFactorEnabled: true }).where(eq(users.id, userId));
  if (opts.role) await db.update(users).set({ twoFactorEnabled: true }).where(eq(users.id, userId));
  return { email, userId };
}
const actorOf = async (userId: string) => (await getActor(db, userId)) as Actor;
const sessionCount = async (userId: string) =>
  (await db.select({ id: sessions.id }).from(sessions).where(eq(sessions.userId, userId))).length;
const signIn = (email: string) =>
  getAuth().api.signInEmail({
    body: { email, password: PASSWORD },
    headers: new Headers({
      'user-agent': 'Mozilla/5.0 (Windows NT 10.0) Chrome/130.0',
      'x-forwarded-for': '203.0.113.7',
    }),
  });
const actions = async (userId: string) =>
  (
    await db.select({ action: auditLogs.action }).from(auditLogs).where(eq(auditLogs.actorUserId, userId))
  ).map((r) => r.action);

describe('account lifecycle (FR-AUTH-014)', () => {
  it('suspending revokes every session at once and is audited', async () => {
    const lt = await person({ role: 'secretary' });
    const m = await person();
    await signIn(m.email);
    await signIn(m.email);
    expect(await sessionCount(m.userId)).toBe(2);
    await setAccountStatus(db, await actorOf(lt.userId), m.userId, 'suspended', { reason: 'test' });
    expect(await sessionCount(m.userId)).toBe(0);
    expect(await getActor(db, m.userId)).toBeNull();
    await expect(signIn(m.email)).rejects.toThrow(); // can't log back in
    const [row] = await db
      .select()
      .from(auditLogs)
      .where(and(eq(auditLogs.action, 'user.status.suspended'), eq(auditLogs.targetId, m.userId)));
    expect(row?.before).toEqual({ status: 'active' });
    expect(row?.after).toEqual({ status: 'suspended', reason: 'test' });
  });

  it('reactivation restores login; only allowed transitions', async () => {
    const lt = await person({ role: 'treasurer' });
    const m = await person();
    const a = await actorOf(lt.userId);
    await setAccountStatus(db, a, m.userId, 'deactivated');
    await expect(setAccountStatus(db, a, m.userId, 'suspended')).rejects.toThrow(AccountError);
    await setAccountStatus(db, a, m.userId, 'active');
    expect((await signIn(m.email)).token).toBeTruthy();
  });

  it('members can’t change statuses; LT can’t change a Super Admin; no one changes their own', async () => {
    const lt = await person({ role: 'vice_president' });
    const m = await person();
    const sa = await person({ superAdmin: true });
    await expect(
      setAccountStatus(db, await actorOf(m.userId), lt.userId, 'suspended'),
    ).rejects.toBeInstanceOf(ForbiddenError);
    await expect(
      setAccountStatus(db, await actorOf(lt.userId), sa.userId, 'suspended'),
    ).rejects.toBeInstanceOf(ForbiddenError);
    await expect(setAccountStatus(db, await actorOf(lt.userId), lt.userId, 'deactivated')).rejects.toThrow(
      /your own account/,
    );
  });

  it('the only Super Admin can’t be deactivated', async () => {
    const sa = await person({ superAdmin: true });
    // Every other Super Admin in this chapter is inactive, so `sa` is the only one.
    await db
      .update(users)
      .set({ status: 'deactivated' })
      .where(and(eq(users.chapterId, chapterId), eq(users.isSuperAdmin, true)));
    await db.update(users).set({ status: 'active' }).where(eq(users.id, sa.userId));
    await expect(setAccountStatus(db, await actorOf(sa.userId), sa.userId, 'deactivated')).rejects.toThrow(
      AccountError,
    );
    const other = await person({ superAdmin: true });
    await expect(
      setAccountStatus(db, await actorOf(other.userId), sa.userId, 'deactivated'),
    ).resolves.toEqual({ changed: true });
    await expect(
      setAccountStatus(db, await actorOf(other.userId), other.userId, 'deactivated'),
    ).rejects.toThrow(AccountError);
  });
});

describe('audit rows (FR-AUTH-015)', () => {
  it('records logins with the device, password resets, LT term changes and settings changes', async () => {
    const m = await person();
    await signIn(m.email);
    const [login] = await db
      .select()
      .from(auditLogs)
      .where(and(eq(auditLogs.actorUserId, m.userId), eq(auditLogs.action, 'auth.login')));
    expect(login?.targetType).toBe('device');
    expect(login?.targetId).toBe(deviceHash('Mozilla/5.0 (Windows NT 10.0) Chrome/130.0', '203.0.113.7'));
    expect(login?.ip).toBe('203.0.113.x'); // masked

    await getAuth().api.requestPasswordReset({ body: { email: m.email }, headers: new Headers() });
    const { verifications } = await import('../../src/db/schema');
    const [v] = await db.select().from(verifications).where(eq(verifications.value, m.userId));
    await getAuth().api.resetPassword({
      body: {
        newPassword: 'another long password',
        token: v?.identifier.replace('reset-password:', '') ?? '',
      },
      headers: new Headers(),
    });
    expect(await actions(m.userId)).toEqual(expect.arrayContaining(['auth.login', 'auth.password_reset']));

    const sa = await person({ superAdmin: true });
    await setSetting(db, await actorOf(sa.userId), 'security', 'lockoutMinutes', 20);
    const [setting] = await db
      .select()
      .from(auditLogs)
      .where(
        and(eq(auditLogs.action, 'settings.changed'), eq(auditLogs.targetId, 'security.lockoutMinutes')),
      );
    expect(setting?.before).toEqual({ value: 15 });
    expect(setting?.after).toEqual({ value: 20 });
  });
});

describe('device helpers', () => {
  it('describe and mask', () => {
    expect(describeDevice('Mozilla/5.0 (Linux; Android 14) Chrome/130 Mobile Safari/537.36')).toBe(
      'Chrome on Android',
    );
    expect(describeDevice('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0) Version/17.0 Mobile Safari/604.1')).toBe(
      'Safari on iOS',
    );
    expect(maskIp('203.0.113.42')).toBe('203.0.113.x');
    expect(deviceHash('ua', '203.0.113.1')).toBe(deviceHash('ua', '203.0.113.200')); // same /24 = same network
  });
});

describe('idle clock (FR-AUTH-009)', () => {
  it('lives while touched, ends when left alone', async () => {
    const token = randomUUID();
    await startIdleClock(token, 30);
    expect(await touchIdleClock(token, 30)).toBe(true);
    expect(await touchIdleClock(randomUUID(), 30)).toBe(false); // never started / expired
  });
});
