import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { AuthFrame } from '@/components/app/auth-frame';
import { logoutAction } from '@/server/actions/auth';
import { safeNext } from '@/server/auth/redirect';
import { getCurrentActor } from '@/server/auth/session';
import { SetupWizard } from './setup-wizard';

export const metadata: Metadata = {
  title: 'Set up two-step verification',
  robots: { index: false, follow: false },
};

type Props = { searchParams: Promise<{ next?: string }> };

/** 2FA enrolment (FR-AUTH-007). Forced for LT/Super Admin while the Super Admin setting requires it. */
export default async function TwoFactorSetupPage({ searchParams }: Props) {
  const { next } = await searchParams;
  const actor = await getCurrentActor();
  if (!actor) redirect('/login?next=/login/2fa/setup');
  // No redirect when 2FA is already on: turning it on refreshes the session cookie, which re-renders
  // this page, and the wizard must stay to show the recovery codes.

  return (
    <AuthFrame
      title="Set up two-step verification"
      subtitle={
        actor.mfaSetupRequired
          ? 'Your role can see and change every member’s details, so your account needs a second step at login.'
          : 'Add a second step at login for extra protection.'
      }
      footer={
        <form action={logoutAction}>
          <button type="submit" className="font-semibold text-brand-2 hover:text-brand">
            Log out
          </button>
        </form>
      }
    >
      <SetupWizard next={next} alreadyOn={actor.twoFactorEnabled} home={safeNext(next, actor)} />
    </AuthFrame>
  );
}
