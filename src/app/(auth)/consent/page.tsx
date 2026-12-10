import type { Metadata, Route } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { AuthFrame } from '@/components/app/auth-frame';
import { logoutAction } from '@/server/actions/auth';
import { safeNext } from '@/server/auth/redirect';
import { getCurrentActor } from '@/server/auth/session';
import { ConsentForm } from './consent-form';

export const metadata: Metadata = { title: 'Before you start', robots: { index: false, follow: false } };

/**
 * DPDP consent (NFR-COMP-001) for members who joined before the invite form asked for it. New members agree
 * on the invite form, so they never see this page.
 */
export default async function ConsentPage() {
  const actor = await getCurrentActor();
  if (!actor) redirect('/login?next=/consent');
  if (!actor.consentRequired) redirect(safeNext(null, actor));
  return (
    <AuthFrame
      title="Before you start"
      subtitle="Your member page is public. Here is what that means, in short."
      footer={
        <form action={logoutAction}>
          <button type="submit" className="font-semibold text-brand-2 hover:text-brand">
            Log out
          </button>
        </form>
      }
    >
      <ul className="mb-6 flex flex-col gap-3 text-[15px] leading-relaxed text-ink">
        <li>
          <b>Public:</b> what you publish on your member page (photo, business, services, the contact details
          you choose to show).
        </li>
        <li>
          <b>Private:</b> your login email, mobile number unless you show it, and your membership dates.
        </li>
        <li>
          <b>Enquiries</b> people send from your page go to you only. The chapter team sees your account for
          membership admin.
        </li>
        <li>You can download your data or ask for it to be deleted at any time from your profile.</li>
      </ul>
      <p className="mb-5 text-sm text-muted">
        Read the full{' '}
        <Link href={'/privacy' as Route} target="_blank" className="font-semibold text-brand-2 underline">
          privacy notice
        </Link>
        .
      </p>
      <ConsentForm />
    </AuthFrame>
  );
}
