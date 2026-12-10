import type { Metadata } from 'next';
import Link from 'next/link';
import { AuthFrame } from '@/components/app/auth-frame';
import { buttonClass } from '@/components/ui/button';
import { Tile } from '@/components/ui/feedback';
import { getDb } from '@/db';
import { getChapter } from '@/server/chapter';
import { checkInvite } from '@/server/services/invites';
import { getSetting } from '@/server/settings';
import { InviteForm } from './invite-form';

export const metadata: Metadata = { title: 'Set your password', robots: { index: false, follow: false } };

type Props = { params: Promise<{ token: string }> };

const DEAD = {
  used: {
    title: 'This link has already been used',
    text: 'Your account is set up. Log in with your email and password.',
    cta: 'Go to log in',
  },
  expired: {
    title: 'This invite link has expired',
    text: 'Invite links last 7 days. Ask your chapter’s LT to send you a new one.',
    cta: 'Back to log in',
  },
  invalid: {
    title: 'This invite link isn’t valid',
    text: 'Check that you opened the full link from your email, or ask your LT to send a new one.',
    cta: 'Back to log in',
  },
} as const;

/** Invite acceptance (FR-AUTH-004): set password → active → role dashboard. */
export default async function InvitePage({ params }: Props) {
  const { token } = await params;
  const db = getDb();
  const check = await checkInvite(db, token);

  if (check.state !== 'valid') {
    const d = DEAD[check.state];
    return (
      <AuthFrame title={d.title}>
        <div className="flex flex-col items-start gap-4">
          <Tile icon={check.state === 'used' ? 'check' : 'clock'} tone="soft" />
          <p className="text-muted">{d.text}</p>
          <Link href="/login" className={buttonClass('primary', 'md', true)}>
            {d.cta}
          </Link>
        </div>
      </AuthFrame>
    );
  }

  const first = check.user.name.replace(/^Dr\.\s*/, '').split(' ')[0];
  const minLength = await getSetting(db, (await getChapter()).id, 'security', 'passwordMinLength');
  return (
    <AuthFrame
      title={`Welcome, ${first}`}
      subtitle={
        <>
          Set a password for your LVB Pluto account <b className="text-ink">{check.user.email}</b>.
        </>
      }
    >
      <InviteForm token={token} email={check.user.email} minLength={minLength} />
    </AuthFrame>
  );
}
