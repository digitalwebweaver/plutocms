import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { AuthFrame, AuthNotice } from '@/components/app/auth-frame';
import { safeNext } from '@/server/auth/redirect';
import { getCurrentActor } from '@/server/auth/session';
import { LoginPanel } from './login-panel';

export const metadata: Metadata = { title: 'Log in', robots: { index: false, follow: false } };

type Props = {
  searchParams: Promise<{ next?: string; reset?: string; error?: string; reason?: string; email?: string }>;
};

export default async function LoginPage({ searchParams }: Props) {
  const { next, reset, error, reason, email } = await searchParams;
  const actor = await getCurrentActor();
  if (actor) redirect(safeNext(next, actor));

  return (
    <AuthFrame
      title="Log in"
      subtitle="Welcome back to LVB Pluto."
      footer="Accounts are created by your chapter’s leadership team."
    >
      {reset && <AuthNotice tone="success">Password updated. Log in with your new password.</AuthNotice>}
      {email === 'changed' && (
        <AuthNotice tone="success">Your email address is confirmed. Log in with your new email.</AuthNotice>
      )}
      {reason === 'idle' && (
        <AuthNotice tone="success">
          You were logged out after a period of inactivity. Log in again to continue.
        </AuthNotice>
      )}
      {reason === 'inactive' && (
        <AuthNotice tone="error">
          Your account isn’t active. Contact your chapter’s leadership team.
        </AuthNotice>
      )}
      {error && (
        <AuthNotice tone="error">
          That login link has expired or was already used. Request a new one.
        </AuthNotice>
      )}
      <LoginPanel next={next} />
    </AuthFrame>
  );
}
