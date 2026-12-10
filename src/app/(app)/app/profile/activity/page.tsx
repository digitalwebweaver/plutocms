import type { Metadata } from 'next';
import { AppBar, AppPage } from '@/components/app/app-shell';
import { AuditList } from '@/components/app/audit-list';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/feedback';
import { getDb } from '@/db';
import { requireArea } from '@/server/auth/session';
import { myActivity } from '@/server/services/audit-log';

export const metadata: Metadata = { title: 'My activity', robots: { index: false } };

/** FR-LT-010: a member sees only their own activity (by them or about them). */
export default async function MyActivityPage() {
  const actor = await requireArea('app');
  const entries = await myActivity(getDb(), actor);
  return (
    <>
      <AppBar title="My activity" back="/app/profile" />
      <AppPage
        title="My activity"
        subtitle="The last 50 logins and changes to your account and page, by you or the LT."
      >
        <div className="max-w-3xl">
          {entries.length === 0 ? (
            <Card>
              <EmptyState icon="list" title="No activity yet" />
            </Card>
          ) : (
            <AuditList entries={entries} label="My activity" />
          )}
        </div>
      </AppPage>
    </>
  );
}
