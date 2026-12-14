'use server';

import { and, eq, inArray } from 'drizzle-orm';
import { headers } from 'next/headers';
import type { Route } from 'next';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { getDb } from '@/db';
import { users } from '@/db/schema';
import { normalizePhone } from '@/lib/format';
import { getActor } from '@/server/auth/actor';
import { getAuth } from '@/server/auth/index';
import { burnVerifyTime } from '@/server/auth/password';
import { safeNext } from '@/server/auth/redirect';
import { getCurrentActor, requestMeta } from '@/server/auth/session';
import { isHoneypotFilled } from '@/lib/honeypot';
import { clientIp } from '@/lib/rate-limit';
import {
  clearLoginFailures,
  limit,
  LIMITS,
  loginLock,
  recordLoginFailure,
  tooManyMessage,
} from '@/server/auth/login-guard';
import { checkPasswordPolicy } from '@/server/auth/password-policy';
import { getChapter } from '@/server/chapter';
import { audit } from '@/server/services/audit';
import { createHash } from 'node:crypto';
import { acceptInvite } from '@/server/services/invites';
import { getSetting } from '@/server/settings';

export type LoginState = {
  error?: string;
  fieldErrors?: { identifier?: string; password?: string };
  identifier?: string;
};

/** One message for every credential failure: never reveal whether an account exists. */
const GENERIC = 'Email or password is incorrect.';

const loginSchema = z.object({
  identifier: z.string().trim().min(1, 'Enter your email or mobile number').max(255),
  password: z.string().min(1, 'Enter your password').max(256),
  next: z.string().max(500).optional(),
});

/** Mobile login: look up the account by its unique mobile number, then sign in by email. */
async function findLoginUser(chapterId: number, identifier: string) {
  const byEmail = identifier.includes('@');
  const mobile = byEmail ? null : normalizePhone(identifier);
  if (!byEmail && !mobile) return undefined;
  const [user] = await getDb()
    .select({
      id: users.id,
      email: users.email,
      status: users.status,
      twoFactorEnabled: users.twoFactorEnabled,
    })
    .from(users)
    .where(
      and(
        eq(users.chapterId, chapterId),
        byEmail ? eq(users.email, identifier.toLowerCase()) : eq(users.mobile, mobile ?? ''),
      ),
    );
  return user;
}

/**
 * Failed logins are audited (FR-AUTH-015): against the account when it exists, otherwise against a
 * hash of what was typed, so unknown identifiers aren't stored in clear.
 */
async function loginFailed(chapterId: number, identifier: string, userId: string | null, h: Headers) {
  const db = getDb();
  await recordLoginFailure(db, chapterId, identifier);
  await audit(db, {
    chapterId,
    actorUserId: userId,
    action: 'auth.login_failed',
    targetType: userId ? 'user' : 'identifier',
    targetId: userId ?? createHash('sha256').update(identifier.toLowerCase()).digest('hex').slice(0, 32),
    ip: clientIp(h),
    userAgent: h.get('user-agent'),
  });
}

/** Password login with email or mobile (FR-AUTH-001, FR-AUTH-008). */
export async function loginAction(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const parsed = loginSchema.safeParse({
    identifier: formData.get('identifier'),
    password: formData.get('password'),
    next: formData.get('next') || undefined,
  });
  const identifier = String(formData.get('identifier') ?? '');
  if (!parsed.success) {
    const f = parsed.error.flatten().fieldErrors;
    return { identifier, fieldErrors: { identifier: f.identifier?.[0], password: f.password?.[0] } };
  }
  const { password, next } = parsed.data;
  const db = getDb();
  const chapter = await getChapter();
  const h = await headers();

  // Lockout (FR-AUTH-012) and per-IP limit, checked before the password: a locked account stays
  // locked even with the right password, and unknown accounts lock the same way.
  const ip = await limit({ key: `login-ip:${clientIp(h)}`, ...LIMITS.loginPerIp });
  if (!ip.allowed) return { identifier, error: tooManyMessage(ip.retryAfterSeconds) };
  const lock = await loginLock(db, chapter.id, parsed.data.identifier);
  if (lock.locked) return { identifier, error: tooManyMessage(lock.retryAfterSeconds) };

  const user = await findLoginUser(chapter.id, parsed.data.identifier);
  const failed = (userId: string | null) => loginFailed(chapter.id, parsed.data.identifier, userId, h);

  if (!user || user.status !== 'active') {
    await burnVerifyTime(password);
    await failed(null);
    return { identifier, error: GENERIC };
  }

  let res: Awaited<ReturnType<ReturnType<typeof getAuth>['api']['signInEmail']>>;
  try {
    res = await getAuth().api.signInEmail({ body: { email: user.email, password }, headers: h });
  } catch {
    await failed(user.id);
    return { identifier, error: GENERIC };
  }
  await clearLoginFailures(parsed.data.identifier);

  // 2FA account: Better Auth set a short-lived two-factor cookie instead of a session (FR-AUTH-007).
  if ('twoFactorRedirect' in res && res.twoFactorRedirect) {
    redirect(`/login/2fa${next ? `?next=${encodeURIComponent(next)}` : ''}` as Route);
  }

  const actor = await getActor(db, user.id);
  if (!actor) return { identifier, error: GENERIC };
  redirect(safeNext(next, actor));
}

// ---------------------------------------------------------------------------------------------
// Login with an emailed code (FR-AUTH-002, restored by the owner 2026-12-14, D100). For members: accounts
// with 2FA never get a code. A code also activates an invited account (it proves the email address).

export type CodeState = { error?: string; sent?: boolean; identifier?: string };

const identifierSchema = z.string().trim().min(1, 'Enter your email or mobile number').max(255);
const CODE_FAILED = 'That code is wrong or has expired. Check the latest email, or ask for a new code.';

/** Step 1: email a 6-digit code. Always the same answer, whether or not the account exists. */
export async function requestLoginCodeAction(_prev: CodeState, formData: FormData): Promise<CodeState> {
  const parsed = identifierSchema.safeParse(formData.get('identifier'));
  const identifier = String(formData.get('identifier') ?? '');
  if (!parsed.success) return { identifier, error: parsed.error.issues[0]?.message };
  if (isHoneypotFilled(formData)) return { sent: true, identifier };
  const h = await headers();
  const allowed = await limit(
    { key: `code-id:${parsed.data.toLowerCase()}`, ...LIMITS.codePerIdentifier },
    { key: `code-ip:${clientIp(h)}`, ...LIMITS.codePerIp },
  );
  if (!allowed.allowed) return { identifier, error: tooManyMessage(allowed.retryAfterSeconds) };
  const chapter = await getChapter();
  const user = await findLoginUser(chapter.id, parsed.data);
  if (user) {
    try {
      await getAuth().api.sendVerificationOTP({ body: { email: user.email, type: 'sign-in' }, headers: h });
    } catch {
      return { identifier, error: 'We couldn’t send the email just now. Try again in a minute.' };
    }
  }
  return { sent: true, identifier: parsed.data };
}

/** Step 2: check the code, activate an invited account, sign in. Wrong codes count towards the lockout. */
export async function verifyLoginCodeAction(_prev: CodeState, formData: FormData): Promise<CodeState> {
  const parsedId = identifierSchema.safeParse(formData.get('identifier'));
  const otp = String(formData.get('code') ?? '').trim();
  const next = String(formData.get('next') ?? '') || undefined;
  if (!parsedId.success) return { error: parsedId.error.issues[0]?.message };
  const identifier = parsedId.data;
  if (!/^\d{6}$/.test(otp))
    return { sent: true, identifier, error: 'Enter the 6-digit code from the email.' };

  const db = getDb();
  const chapter = await getChapter();
  const h = await headers();
  const ip = await limit({ key: `login-ip:${clientIp(h)}`, ...LIMITS.loginPerIp });
  if (!ip.allowed) return { sent: true, identifier, error: tooManyMessage(ip.retryAfterSeconds) };
  const lock = await loginLock(db, chapter.id, identifier);
  if (lock.locked) return { sent: true, identifier, error: tooManyMessage(lock.retryAfterSeconds) };

  const user = await findLoginUser(chapter.id, identifier);
  const usable = user && !user.twoFactorEnabled && (user.status === 'active' || user.status === 'invited');
  const fail = async () => {
    await loginFailed(chapter.id, identifier, user?.id ?? null, h);
    return { sent: true, identifier, error: CODE_FAILED };
  };
  if (!user || !usable) return fail();

  const auth = getAuth();
  try {
    // Check first (the code stays valid), so the account can be marked verified/active before sign-in.
    await auth.api.checkVerificationOTP({ body: { email: user.email, type: 'sign-in', otp }, headers: h });
  } catch {
    return fail();
  }
  await db
    .update(users)
    .set({ emailVerified: true, status: 'active' })
    .where(and(eq(users.id, user.id), inArray(users.status, ['active', 'invited'])));
  if (user.status === 'invited')
    await audit(db, {
      chapterId: chapter.id,
      actorUserId: user.id,
      action: 'auth.activated_by_code',
      targetType: 'user',
      targetId: user.id,
      ip: clientIp(h),
    });
  try {
    await auth.api.signInEmailOTP({ body: { email: user.email, otp }, headers: h });
  } catch {
    return fail();
  }
  await clearLoginFailures(identifier);
  const actor = await getActor(db, user.id);
  if (!actor) return { sent: true, identifier, error: CODE_FAILED };
  redirect(safeNext(next, actor));
}

export async function logoutAction() {
  const h = await headers();
  const session = await getAuth()
    .api.getSession({ headers: h })
    .catch(() => null);
  if (session) {
    const [u] = await getDb()
      .select({ chapterId: users.chapterId })
      .from(users)
      .where(eq(users.id, session.user.id));
    if (u) {
      await audit(getDb(), {
        chapterId: u.chapterId,
        actorUserId: session.user.id,
        action: 'auth.logout',
        targetType: 'user',
        targetId: session.user.id,
        ip: clientIp(h),
        userAgent: h.get('user-agent'),
      });
    }
  }
  await getAuth()
    .api.signOut({ headers: await headers() })
    .catch(() => undefined);
  redirect('/login');
}

// ---------------------------------------------------------------------------------------------
// 1B: password reset, invite acceptance

const emailSchema = z.email('Enter a valid email address').trim().toLowerCase().max(255);

export type PasswordFormState = {
  error?: string;
  fieldErrors?: { password?: string; confirm?: string; consent?: string };
  done?: boolean;
  email?: string;
};

/** Forgot password (FR-AUTH-006): always the same answer, whether or not the account exists. */
export async function forgotPasswordAction(
  prev: PasswordFormState,
  formData: FormData,
): Promise<PasswordFormState> {
  const parsed = emailSchema.safeParse(formData.get('email'));
  if (!parsed.success) return { fieldErrors: {}, error: parsed.error.issues[0]?.message };
  if (isHoneypotFilled(formData)) return { done: true, email: parsed.data };
  const h = await headers();
  const allowed = await limit(
    { key: `reset-email:${parsed.data}`, ...LIMITS.resetPerEmail },
    { key: `reset-ip:${clientIp(h)}`, ...LIMITS.resetPerIp },
  );
  if (!allowed.allowed) return { error: tooManyMessage(allowed.retryAfterSeconds) };
  try {
    await getAuth().api.requestPasswordReset({ body: { email: parsed.data }, headers: h });
  } catch {
    // ignore: no enumeration
  }
  return { done: true, email: parsed.data };
}

async function validateNewPassword(formData: FormData, email?: string) {
  const password = String(formData.get('password') ?? '');
  const confirm = String(formData.get('confirm') ?? '');
  const chapter = await getChapter();
  const minLength = await getSetting(getDb(), chapter.id, 'security', 'passwordMinLength');
  const problem = checkPasswordPolicy(password, { minLength, email });
  if (problem) return { password, fieldErrors: { password: problem } };
  if (password !== confirm) return { password, fieldErrors: { confirm: 'The passwords don’t match.' } };
  return { password, fieldErrors: undefined };
}

/** Reset password from the emailed link; Better Auth revokes every other session. */
export async function resetPasswordAction(
  prev: PasswordFormState,
  formData: FormData,
): Promise<PasswordFormState> {
  const token = String(formData.get('token') ?? '');
  const { password, fieldErrors } = await validateNewPassword(formData);
  if (fieldErrors) return { fieldErrors };
  try {
    await getAuth().api.resetPassword({ body: { newPassword: password, token }, headers: await headers() });
  } catch {
    return { error: 'This reset link has expired or was already used. Request a new one.' };
  }
  redirect('/login?reset=1');
}

/** Accept an invite: set the password, activate, sign in, go to the role dashboard (FR-AUTH-004). */
export async function acceptInviteAction(
  prev: PasswordFormState,
  formData: FormData,
): Promise<PasswordFormState> {
  const token = String(formData.get('token') ?? '');
  const email = String(formData.get('email') ?? '');
  const { password, fieldErrors } = await validateNewPassword(formData, email);
  const consent = formData.get('consent') === 'on';
  if (fieldErrors || !consent)
    return {
      fieldErrors: {
        ...fieldErrors,
        ...(consent ? {} : { consent: 'Please read and agree to the privacy notice to continue.' }),
      },
    };
  const db = getDb();
  const result = await acceptInvite(db, token, password);
  if (!result.ok) {
    const msg = {
      used: 'This invite link has already been used. Log in with your password instead.',
      expired: 'This invite link has expired. Ask your LT to send a new one.',
      invalid: 'This invite link isn’t valid. Ask your LT to send a new one.',
    } as const;
    return { error: msg[result.state as keyof typeof msg] ?? msg.invalid };
  }
  await getAuth().api.signInEmail({ body: { email: result.user.email, password }, headers: await headers() });
  const actor = await getActor(db, result.user.id);
  redirect(actor ? safeNext(null, actor) : '/login');
}

/** DPDP consent (NFR-COMP-001): recorded once, audited; then on to the role's home. */
export async function giveConsentAction(
  _prev: { error?: string },
  formData: FormData,
): Promise<{ error?: string }> {
  if (formData.get('consent') !== 'on') return { error: 'Please tick the box to agree, or log out.' };
  const actor = await getCurrentActor();
  if (!actor) redirect('/login?next=/consent');
  const db = getDb();
  await db.update(users).set({ consentAt: new Date() }).where(eq(users.id, actor.userId));
  const meta = await requestMeta();
  await audit(db, {
    chapterId: actor.chapterId,
    actorUserId: actor.userId,
    action: 'auth.consent_given',
    targetType: 'user',
    targetId: actor.userId,
    ip: meta.ip,
  });
  const fresh = await getActor(db, actor.userId);
  redirect(fresh ? safeNext(null, fresh) : '/login');
}
