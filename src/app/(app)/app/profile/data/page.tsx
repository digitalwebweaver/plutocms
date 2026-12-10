import type { Metadata } from 'next';
import Link from 'next/link';
import { AppBar, AppPage } from '@/components/app/app-shell';
import { buttonClass } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Icon } from '@/components/ui/icon';
import { requireArea } from '@/server/auth/session';
import { DeleteRequest } from './delete-request';

export const metadata: Metadata = { title: 'Your data', robots: { index: false } };

/** NFR-COMP-002 (DPDP Act): download everything we hold, or ask for it to be deleted. */
export default async function YourDataPage() {
  const actor = await requireArea('app');
  return (
    <>
      <AppBar title="Your data" back="/app/profile" />
      <AppPage title="Your data" subtitle="What we hold about you, and your choices.">
        <div className="flex max-w-xl flex-col gap-5">
          <Card className="flex flex-col gap-3">
            <h2 className="text-lg font-bold text-ink">Download my data</h2>
            <p className="text-muted">
              One file with your account, your page (every version), your photos and documents as links, the
              enquiries you received and your chapter roles.
            </p>
            {actor.memberId && (
              <a
                href="/app/profile/export"
                download
                className={buttonClass('secondary', 'md') + ' self-start'}
              >
                <Icon name="download" /> Download (JSON)
              </a>
            )}
          </Card>
          <Card className="flex flex-col gap-3">
            <h2 className="text-lg font-bold text-ink">Delete my data</h2>
            <p className="text-muted">
              Your page, photos, enquiries and login are removed. The activity log keeps a record that a
              “Deleted member” existed. The chapter admin confirms with you first; backups age out within 30
              days.
            </p>
            {actor.memberId && <DeleteRequest />}
          </Card>
          <p className="text-sm text-muted">
            Read the{' '}
            <Link href="/privacy" className="font-semibold text-brand underline">
              privacy notice
            </Link>{' '}
            for how your data is used.
          </p>
        </div>
      </AppPage>
    </>
  );
}
