'use server';

import { and, eq, ne } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import type { Route } from 'next';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { getDb } from '@/db';
import { sessions } from '@/db/schema';
import { getAuth } from '@/server/auth/index';
import { checkPasswordPolicy } from '@/server/auth/password-policy';
import { getCurrentActor, getSession, requestMeta } from '@/server/auth/session';
import { audit } from '@/server/services/audit';
import { getSetting } from '@/server/settings';

/** Account security (FR-AUTH-010/016): password, own 2FA, sessions, login email. */

export type FormState = {
  ok?: boolean;
  message?: string;
  error?: string;
  fieldErrors?: Record<string, string>;
};

const SECURITY_PATHS = ['/app/profile/security', '/admin/profile'] as const;
const refresh = () => SECURITY_PATHS.forEach((p) => revalidatePath(p));

async function me() {
  const actor = await getCurrentActor();
  if (!actor) throw new Error('Not logged in');
  return actor;
}

export async function changePasswordAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const actor = await me();
  const current = String(formData.get('current') ?? '');
  const password = String(formData.get('password') ?? '');
  const confirm = String(formData.get('confirm') ?? '');
  if (!current) return { fieldErrors: { current: 'Enter your current password' } };
  const minLength = await getSetting(getDb(), actor.chapterId, 'security', 'passwordMinLength');
  const problem = checkPasswordPolicy(password, { minLength, email: actor.email });
  if (problem) return { fieldErrors: { password: problem } };
  if (password !== confirm) return { fieldErrors: { confirm: 'The passwords don’t match.' } };
  if (password === current)
    return { fieldErrors: { password: 'Choose a password you haven’t used here before.' } };
  try {
    await getAuth().api.changePassword({
      body: { currentPassword: current, newPassword: password, revokeOtherSessions: true },
      headers: await headers(),
    });
  } catch {
    return { fieldErrors: { current: 'That isn’t your current password.' } };
  }
  await audit(getDb(), {
    chapterId: actor.chapterId,
    actorUserId: actor.userId,
    action: 'auth.password_changed',
    targetType: 'user',
    targetId: actor.userId,
    ...(await requestMeta()),
  });
  // The session cookie was just replaced, so show the result on a fresh render rather than in form state.
  const back = String(formData.get('path') ?? '');
  redirect(
    `${(SECURITY_PATHS as readonly string[]).includes(back) ? back : '/app/profile/security'}?password=changed` as Route,
  );
}

export async function disableTwoFactorAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const actor = await me();
  const required = await getSetting(getDb(), actor.chapterId, 'access', 'ltTwoFactorRequired');
  if (required && (actor.isSuperAdmin || actor.ltRoles.length > 0)) {
    return { error: 'Your role requires two-step verification. The Super Admin can make it optional.' };
  }
  try {
    await getAuth().api.disableTwoFactor({
      body: { password: String(formData.get('password') ?? '') },
      headers: await headers(),
    });
  } catch {
    return { fieldErrors: { password: 'That password is incorrect.' } };
  }
  await audit(getDb(), {
    chapterId: actor.chapterId,
    actorUserId: actor.userId,
    action: 'auth.2fa_disabled',
    targetType: 'user',
    targetId: actor.userId,
    ...(await requestMeta()),
  });
  refresh();
  return { ok: true, message: 'Two-step verification is off.' };
}

/** Log out one other device. Sessions are addressed by id and must belong to this user. */
export async function revokeSessionAction(sessionId: string): Promise<FormState> {
  const actor = await me();
  const current = await getSession();
  const id = z.string().min(1).max(64).parse(sessionId);
  if (id === current?.session.id) return { error: 'Use “Log out” to end this session.' };
  const [res] = await getDb()
    .delete(sessions)
    .where(and(eq(sessions.id, id), eq(sessions.userId, actor.userId)));
  if (res.affectedRows !== 1) return { error: 'That session has already ended.' };
  await audit(getDb(), {
    chapterId: actor.chapterId,
    actorUserId: actor.userId,
    action: 'session.revoked',
    targetType: 'session',
    targetId: id,
    ...(await requestMeta()),
  });
  refresh();
  return { ok: true, message: 'Device logged out.' };
}

export async function revokeOtherSessionsAction(): Promise<FormState> {
  const actor = await me();
  const current = await getSession();
  const [res] = await getDb()
    .delete(sessions)
    .where(and(eq(sessions.userId, actor.userId), ne(sessions.id, current?.session.id ?? '')));
  await audit(getDb(), {
    chapterId: actor.chapterId,
    actorUserId: actor.userId,
    action: 'session.revoked_all_others',
    targetType: 'user',
    targetId: actor.userId,
    after: { count: res.affectedRows },
    ...(await requestMeta()),
  });
  refresh();
  return {
    ok: true,
    message: res.affectedRows ? 'Logged out on all other devices.' : 'No other devices were logged in.',
  };
}

/** Change login email: a confirmation link goes to the new address; the email changes when it's opened. */
export async function changeEmailAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const actor = await me();
  const parsed = z
    .email('Enter a valid email address')
    .trim()
    .toLowerCase()
    .max(255)
    .safeParse(formData.get('email'));
  if (!parsed.success) return { fieldErrors: { email: parsed.error.issues[0]?.message ?? 'Invalid email' } };
  if (parsed.data === actor.email) return { fieldErrors: { email: 'That’s already your email address.' } };
  try {
    await getAuth().api.changeEmail({
      body: { newEmail: parsed.data, callbackURL: '/login?email=changed' },
      headers: await headers(),
    });
  } catch {
    return { error: 'We couldn’t start the change. Try again in a moment.' };
  }
  await audit(getDb(), {
    chapterId: actor.chapterId,
    actorUserId: actor.userId,
    action: 'auth.email_change_requested',
    targetType: 'user',
    targetId: actor.userId,
    after: { newEmail: parsed.data },
    ...(await requestMeta()),
  });
  return {
    ok: true,
    message: `We’ve sent a confirmation link to ${parsed.data}. Your email changes when you open it.`,
  };
}
