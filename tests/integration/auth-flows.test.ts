/**
 * 1B acceptance against the real database and Better Auth: invites, password reset revoking
 * other sessions, email OTP (single use, 10-minute expiry).
 */
import { randomUUID } from 'node:crypto';
import { and, eq, like } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import { createDb } from '../../src/db';
import { accounts, invites, sessions, users, verifications } from '../../src/db/schema';
import { seedBase } from '../../src/db/seed';
import { getAuth } from '../../src/server/auth';
import { verifyPassword } from '../../src/server/auth/password';
import { acceptInvite, checkInvite, createInvite } from '../../src/server/services/invites';
import { insertMember } from '../../src/server/services/members';

const db = createDb(inject('dbUrl'));
let chapterId = 0;
const PASSWORD = 'mango river cycle tea';

beforeAll(async () => {
  ({ chapterId } = await seedBase(db, {
    chapterDomain: 'flows.lvbpluto.local',
    superAdminEmail: 'owner-flows@test.local',
  }));
});
afterAll(() => db.$client.end());

async function newInvitedMember() {
  const email = `flow-${randomUUID()}@test.local`;
  const { userId } = await insertMember(db, {
    chapterId,
    name: 'Flow Tester',
    email,
    businessName: 'Flow Co',
  });
  return { email, userId };
}

async function newActiveMember() {
  const m = await newInvitedMember();
  const { token } = await createInvite(db, { userId: m.userId });
  const res = await acceptInvite(db, token, PASSWORD);
  if (!res.ok) throw new Error('invite failed');
  return m;
}

const sessionCount = async (userId: string) =>
  (await db.select({ id: sessions.id }).from(sessions).where(eq(sessions.userId, userId))).length;

describe('invites (FR-AUTH-003/004)', () => {
  it('stores only a hash, activates the account and sets a working password', async () => {
    const { userId } = await newInvitedMember();
    const { token } = await createInvite(db, { userId });
    const [row] = await db.select().from(invites).where(eq(invites.userId, userId));
    expect(row?.tokenHash).toMatch(/^[0-9a-f]{64}$/);
    expect(row?.tokenHash).not.toContain(token);
    expect((await checkInvite(db, token)).state).toBe('valid');

    const res = await acceptInvite(db, token, PASSWORD);
    expect(res.ok).toBe(true);
    const [user] = await db.select().from(users).where(eq(users.id, userId));
    expect(user?.status).toBe('active');
    expect(user?.emailVerified).toBe(true);
    const [cred] = await db
      .select()
      .from(accounts)
      .where(and(eq(accounts.userId, userId), eq(accounts.providerId, 'credential')));
    expect(await verifyPassword(cred?.password ?? '', PASSWORD)).toBe(true);
  });

  it('works once: a used link reports "used"', async () => {
    const { userId } = await newInvitedMember();
    const { token } = await createInvite(db, { userId });
    expect((await acceptInvite(db, token, PASSWORD)).ok).toBe(true);
    expect(await acceptInvite(db, token, 'another long password')).toEqual({ ok: false, state: 'used' });
  });

  it('expires after 7 days (8-day-old invite → "expired")', async () => {
    const { userId } = await newInvitedMember();
    const eightDaysAgo = new Date(Date.now() - 8 * 86_400_000);
    const { token } = await createInvite(db, { userId, now: eightDaysAgo });
    expect((await checkInvite(db, token)).state).toBe('expired');
    expect((await acceptInvite(db, token, PASSWORD)).ok).toBe(false);
  });

  it('a new invite replaces the old one', async () => {
    const { userId } = await newInvitedMember();
    const first = await createInvite(db, { userId });
    const second = await createInvite(db, { userId });
    expect((await checkInvite(db, first.token)).state).toBe('invalid');
    expect((await checkInvite(db, second.token)).state).toBe('valid');
  });

  it('rejects unknown tokens', async () => {
    expect((await checkInvite(db, 'not-a-real-token')).state).toBe('invalid');
  });
});

describe('password reset (FR-AUTH-006)', () => {
  it('revokes every other session', async () => {
    const { email, userId } = await newActiveMember();
    const auth = getAuth();
    const a = await auth.api.signInEmail({ body: { email, password: PASSWORD }, headers: new Headers() });
    await auth.api.signInEmail({ body: { email, password: PASSWORD }, headers: new Headers() });
    expect(await sessionCount(userId)).toBe(2);

    await auth.api.requestPasswordReset({ body: { email }, headers: new Headers() });
    const [v] = await db
      .select()
      .from(verifications)
      .where(like(verifications.identifier, 'reset-password:%'));
    const token = v?.identifier.replace('reset-password:', '') ?? '';
    await auth.api.resetPassword({
      body: { newPassword: 'brand new long password', token },
      headers: new Headers(),
    });

    expect(await sessionCount(userId)).toBe(0);
    const old = await auth.api.getSession({
      headers: new Headers({ cookie: `cms.session_token=${a.token}` }),
    });
    expect(old).toBeNull();
    // single use
    await expect(
      auth.api.resetPassword({
        body: { newPassword: 'yet another long password', token },
        headers: new Headers(),
      }),
    ).rejects.toThrow();
  });
});

describe('email-code login (FR-AUTH-002, restored D100)', () => {
  it('magic-link login does not exist', async () => {
    const res = await getAuth().handler(
      new Request(`${process.env.BETTER_AUTH_URL ?? 'http://localhost:3005'}/api/auth/sign-in/magic-link`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email: 'nobody@test.local' }),
      }),
    );
    expect(res.status).toBe(404);
  });

  it('a code signs in a member, once; an account with 2FA gets no session from a code', async () => {
    const auth = getAuth();
    const m = await newActiveMember();
    const otp = await auth.api.createVerificationOTP({ body: { email: m.email, type: 'sign-in' } });
    await auth.api.signInEmailOTP({ body: { email: m.email, otp }, headers: new Headers() });
    expect(await sessionCount(m.userId)).toBe(1);
    await expect(
      auth.api.signInEmailOTP({ body: { email: m.email, otp }, headers: new Headers() }),
    ).rejects.toThrow();
    // The password survives a code login (the email was already verified by the invite).
    const [acc] = await db
      .select({ password: accounts.password })
      .from(accounts)
      .where(eq(accounts.userId, m.userId));
    expect(acc?.password).toBeTruthy();

    const lt = await newActiveMember();
    await db.update(users).set({ twoFactorEnabled: true }).where(eq(users.id, lt.userId));
    const ltOtp = await auth.api.createVerificationOTP({ body: { email: lt.email, type: 'sign-in' } });
    await expect(
      auth.api.signInEmailOTP({ body: { email: lt.email, otp: ltOtp }, headers: new Headers() }),
    ).rejects.toThrow();
    expect(await sessionCount(lt.userId)).toBe(0);
  });
});
