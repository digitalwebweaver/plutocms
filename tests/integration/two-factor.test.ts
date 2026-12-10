/**
 * 1D acceptance: 2FA (TOTP, recovery codes, forced enrolment, Super Admin switch), passwordless
 * refused for 2FA accounts, lockout and request limits (real Redis + DB).
 */
import { randomUUID } from 'node:crypto';
import { and, eq, like } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import { createDb } from '../../src/db';
import { ltTerms, sessions, settings, users, verifications, type LtRole } from '../../src/db/schema';
import { ensureTwoFactor, seedBase } from '../../src/db/seed';
import { addDays, todayIn } from '../../src/lib/format';
import { getAuth } from '../../src/server/auth';
import { getActor } from '../../src/server/auth/actor';
import { clearLoginFailures, limit, loginLock, recordLoginFailure } from '../../src/server/auth/login-guard';
import { invalidateSettings } from '../../src/server/settings';
import { permissionsFor } from '../../src/server/rbac/permissions';
import { acceptInvite, createInvite } from '../../src/server/services/invites';
import { insertMember } from '../../src/server/services/members';
import { FIXTURE_BACKUP_CODES, FIXTURE_TOTP_SECRET } from '../fixtures/users';
import { secretFromUri, totp } from '../fixtures/totp';

const db = createDb(inject('dbUrl'));
const PASSWORD = 'mango river cycle tea';
const KEY = process.env.BETTER_AUTH_SECRET ?? '';
let chapterId = 0;

beforeAll(async () => {
  ({ chapterId } = await seedBase(db, {
    chapterDomain: '2fa.lvbpluto.local',
    superAdminEmail: 'owner-2fa@test.local',
  }));
});
afterAll(() => db.$client.end());

/** Fresh active member with a password, optionally an LT role and 2FA. */
async function person({ role, twoFactor }: { role?: LtRole; twoFactor?: boolean } = {}) {
  const email = `tf-${randomUUID()}@test.local`;
  const { userId } = await insertMember(db, { chapterId, name: 'Two Factor', email, businessName: 'TF Co' });
  const { token } = await createInvite(db, { userId });
  await acceptInvite(db, token, PASSWORD);
  if (role) {
    await db
      .insert(ltTerms)
      .values({ chapterId, userId, role, startsOn: addDays(todayIn(), -1), endsOn: addDays(todayIn(), 30) });
  }
  if (twoFactor)
    await ensureTwoFactor(
      db,
      userId,
      { secret: FIXTURE_TOTP_SECRET, backupCodes: [...FIXTURE_BACKUP_CODES] },
      KEY,
    );
  return { email, userId };
}

/** Cookie header from a Better Auth call made with returnHeaders: true. */
const cookies = (h: Headers) =>
  new Headers({
    cookie: h
      .getSetCookie()
      .map((c) => c.split(';')[0])
      .join('; '),
  });

const sessionCount = async (userId: string) =>
  (await db.select({ id: sessions.id }).from(sessions).where(eq(sessions.userId, userId))).length;

async function passwordStep(email: string) {
  const { headers, response } = await getAuth().api.signInEmail({
    body: { email, password: PASSWORD },
    headers: new Headers(),
    returnHeaders: true,
  });
  return { cookie: cookies(headers), response: response as { twoFactorRedirect?: boolean; token?: string } };
}

describe('2FA login (FR-AUTH-007)', () => {
  it('password alone gives no session; a valid authenticator code does', async () => {
    const { email, userId } = await person({ role: 'president', twoFactor: true });
    const { cookie, response } = await passwordStep(email);
    expect(response.twoFactorRedirect).toBe(true);
    expect(await sessionCount(userId)).toBe(0);

    await expect(getAuth().api.verifyTOTP({ body: { code: '000000' }, headers: cookie })).rejects.toThrow();
    const ok = await getAuth().api.verifyTOTP({ body: { code: totp(FIXTURE_TOTP_SECRET) }, headers: cookie });
    expect(ok.user.id).toBe(userId);
    expect(await sessionCount(userId)).toBe(1);
  });

  it('a recovery code works once', async () => {
    const { email } = await person({ twoFactor: true });
    const first = await passwordStep(email);
    await getAuth().api.verifyBackupCode({
      body: { code: FIXTURE_BACKUP_CODES[3] ?? '' },
      headers: first.cookie,
    });
    const second = await passwordStep(email);
    await expect(
      getAuth().api.verifyBackupCode({
        body: { code: FIXTURE_BACKUP_CODES[3] ?? '' },
        headers: second.cookie,
      }),
    ).rejects.toThrow();
  });
});

describe('required enrolment and the Super Admin switch', () => {
  const setRequired = async (value: boolean) => {
    await db
      .insert(settings)
      .values({ chapterId, group: 'access', key: 'ltTwoFactorRequired', value })
      .onDuplicateKeyUpdate({ set: { value } });
    await invalidateSettings(chapterId);
  };

  it('LT without 2FA must enrol and has no permissions until then; switch off → normal access', async () => {
    const { userId } = await person({ role: 'secretary' });
    await setRequired(true);
    const blocked = await getActor(db, userId);
    expect(blocked?.mfaSetupRequired).toBe(true);
    expect(permissionsFor(blocked).size).toBe(0);

    await setRequired(false);
    const free = await getActor(db, userId);
    expect(free?.mfaSetupRequired).toBe(false);
    expect(permissionsFor(free).has('member.create')).toBe(true);
    await setRequired(true);
  });

  it('a plain member is never forced to enrol', async () => {
    const { userId } = await person();
    expect((await getActor(db, userId))?.mfaSetupRequired).toBe(false);
  });

  it('enrolment: enable → scan → verify turns 2FA on and lifts the block', async () => {
    const { email, userId } = await person({ role: 'treasurer' });
    const { cookie } = await passwordStep(email); // no 2FA yet → real session cookie
    const res = await getAuth().api.enableTwoFactor({ body: { password: PASSWORD }, headers: cookie });
    if (!('totpURI' in res)) throw new Error('no totp');
    expect(res.backupCodes).toHaveLength(10);
    const secret = secretFromUri(res.totpURI);
    await getAuth().api.verifyTOTP({ body: { code: totp(secret) }, headers: cookie });
    const [u] = await db.select({ on: users.twoFactorEnabled }).from(users).where(eq(users.id, userId));
    expect(u?.on).toBe(true);
    expect((await getActor(db, userId))?.mfaSetupRequired).toBe(false);
  });
});

describe('lockout and limits (FR-AUTH-012)', () => {
  it('locks after 5 failures, even for an unknown account; clearing unlocks', async () => {
    const id = `nobody-${randomUUID()}@test.local`;
    for (let i = 0; i < 4; i++) await recordLoginFailure(db, chapterId, id);
    expect((await loginLock(db, chapterId, id)).locked).toBe(false);
    await recordLoginFailure(db, chapterId, id);
    const lock = await loginLock(db, chapterId, id);
    expect(lock.locked).toBe(true);
    expect(lock.locked && lock.retryAfterSeconds).toBeGreaterThan(14 * 60);
    expect((await loginLock(db, chapterId, id.toUpperCase())).locked).toBe(true); // case-insensitive
    await clearLoginFailures(id);
    expect((await loginLock(db, chapterId, id)).locked).toBe(false);
  });

  it('allows 3 code requests per email per 15 minutes, then blocks', async () => {
    const key = `code-email:${randomUUID()}`;
    const results = [];
    for (let i = 0; i < 4; i++) results.push((await limit({ key, limit: 3, windowSeconds: 900 })).allowed);
    expect(results).toEqual([true, true, true, false]);
  });
});

describe('password reset revokes other sessions (FR-AUTH-006), with real signed cookies', () => {
  it('both sessions stop working after a reset', async () => {
    const { email, userId } = await person();
    const a = await passwordStep(email);
    const b = await passwordStep(email);
    expect(await getAuth().api.getSession({ headers: a.cookie })).not.toBeNull();
    await getAuth().api.requestPasswordReset({ body: { email }, headers: new Headers() });
    const [v] = await db
      .select()
      .from(verifications)
      .where(and(like(verifications.identifier, 'reset-password:%'), eq(verifications.value, userId)));
    const token = v?.identifier.replace('reset-password:', '') ?? '';
    await getAuth().api.resetPassword({
      body: { newPassword: 'brand new long password', token },
      headers: new Headers(),
    });
    expect(await getAuth().api.getSession({ headers: a.cookie })).toBeNull();
    expect(await getAuth().api.getSession({ headers: b.cookie })).toBeNull();
  });
});
