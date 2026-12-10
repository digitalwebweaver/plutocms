'use server';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import QRCode from 'qrcode';
import { z } from 'zod';
import { getDb } from '@/db';
import { getActor } from '@/server/auth/actor';
import { getAuth } from '@/server/auth/index';
import { safeNext } from '@/server/auth/redirect';
import { getCurrentActor, requestMeta } from '@/server/auth/session';
import { audit } from '@/server/services/audit';

/** 2FA at login (FR-AUTH-007): authenticator code, a recovery code, or a code emailed as backup. */

export type ChallengeState = { error?: string; emailSent?: boolean };

const codeSchema = z.string().trim().min(6).max(20);

export async function verifySecondFactorAction(
  _prev: ChallengeState,
  formData: FormData,
): Promise<ChallengeState> {
  const method = String(formData.get('method') ?? 'totp');
  const parsed = codeSchema.safeParse(formData.get('code'));
  const next = String(formData.get('next') ?? '') || null;
  if (!parsed.success) return { error: 'Enter your code' };
  const code = method === 'backup' ? parsed.data : parsed.data.replace(/\D/g, '');
  const auth = getAuth();
  const h = await headers();
  let userId: string;
  try {
    const res =
      method === 'backup'
        ? await auth.api.verifyBackupCode({ body: { code }, headers: h })
        : method === 'email'
          ? await auth.api.verifyTwoFactorOTP({ body: { code }, headers: h })
          : await auth.api.verifyTOTP({ body: { code }, headers: h });
    userId = res.user.id;
  } catch {
    return {
      error:
        method === 'backup'
          ? 'That recovery code isn’t valid or was already used.'
          : 'That code didn’t work. Check the latest code, or start again from the login page.',
    };
  }
  const actor = await getActor(getDb(), userId);
  redirect(actor ? safeNext(next, actor) : '/login');
}

export async function sendSecondFactorEmailAction(): Promise<ChallengeState> {
  try {
    await getAuth().api.sendTwoFactorOTP({ headers: await headers() });
  } catch {
    return { error: 'Your login timed out. Start again from the login page.' };
  }
  return { emailSent: true };
}

/** Enrolment (FR-AUTH-007): confirm password → scan QR → verify one code → save recovery codes. */
export type SetupState = {
  step: 'password' | 'verify';
  error?: string;
  qr?: string;
  manualKey?: string;
  backupCodes?: string[];
};

export async function startTwoFactorSetupAction(_prev: SetupState, formData: FormData): Promise<SetupState> {
  if (!(await getCurrentActor())) redirect('/login');
  const password = String(formData.get('password') ?? '');
  if (!password) return { step: 'password', error: 'Enter your password' };
  try {
    const res = await getAuth().api.enableTwoFactor({
      body: { password, issuer: 'LVB Pluto' },
      headers: await headers(),
    });
    if (!('totpURI' in res)) throw new Error('Authenticator setup unavailable');
    const { totpURI, backupCodes } = res;
    const qr = await QRCode.toDataURL(totpURI, {
      margin: 1,
      width: 240,
      color: { dark: '#0E2433', light: '#FFFFFF' },
    });
    const manualKey = new URL(totpURI).searchParams.get('secret') ?? '';
    return { step: 'verify', qr, manualKey, backupCodes };
  } catch {
    return { step: 'password', error: 'That password is incorrect.' };
  }
}

export async function confirmTwoFactorSetupAction(
  _prev: SetupState,
  formData: FormData,
): Promise<SetupState> {
  const code = String(formData.get('code') ?? '').replace(/\D/g, '');
  if (code.length !== 6) return { step: 'verify', error: 'Enter the 6-digit code from your app' };
  let userId: string;
  try {
    const res = await getAuth().api.verifyTOTP({ body: { code }, headers: await headers() });
    userId = res.user.id;
  } catch {
    return {
      step: 'verify',
      error: 'That code didn’t match. Check your phone’s time is set automatically and try the latest code.',
    };
  }
  // 2FA is on. Go straight on: the session cookie was just replaced, so don't wait for a re-render.
  const actor = await getActor(getDb(), userId);
  if (actor) {
    await audit(getDb(), {
      chapterId: actor.chapterId,
      actorUserId: userId,
      action: 'auth.2fa_enabled',
      targetType: 'user',
      targetId: userId,
      ...(await requestMeta()),
    });
  }
  redirect(actor ? safeNext(String(formData.get('next') ?? '') || null, actor) : '/login');
}
