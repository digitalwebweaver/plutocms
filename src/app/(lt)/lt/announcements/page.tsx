import type { Metadata } from 'next';
import { AppBar, AppPage } from '@/components/app/app-shell';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/feedback';
import { getDb } from '@/db';
import { formatDateTime } from '@/lib/format';
import { requirePagePermission } from '@/server/auth/session';
import { listAnnouncements } from '@/server/services/announcements';
import { ComposeAnnouncement } from './compose';

export const metadata: Metadata = { title: 'Announcements', robots: { index: false } };

/** FR-LT-005: notices to all active members. */
export default async function AnnouncementsPage() {
  const actor = await requirePagePermission('lt', 'announcement.send');
  const sent = await listAnnouncements(getDb(), actor);
  return (
    <>
      <AppBar title="Announcements" back="/lt" />
      <AppPage
        title="Announcements"
        subtitle="A short notice to every active member: in the app, and by push or email if you choose."
      >
        <div className="grid max-w-5xl grid-cols-1 gap-5 lg:grid-cols-2 lg:items-start">
          <Card>
            <ComposeAnnouncement />
          </Card>
          <section aria-labelledby="sent-h" className="flex flex-col gap-3">
            <h2 id="sent-h" className="text-lg font-extrabold text-ink">
              Sent
            </h2>
            {sent.length === 0 ? (
              <Card>
                <EmptyState icon="bell" title="No announcements yet" />
              </Card>
            ) : (
              <ul className="flex flex-col gap-2" aria-label="Sent announcements">
                {sent.map((a) => (
                  <li key={a.id} className="rounded-card border border-line bg-surface p-4">
                    <p className="font-bold text-ink">{a.title}</p>
                    <p className="mt-1 line-clamp-3 text-sm whitespace-pre-line text-muted">{a.body}</p>
                    <p className="mt-2 text-[12.5px] text-muted">
                      {a.sentAt ? formatDateTime(a.sentAt) : ''}
                      {a.by ? ` · ${a.by}` : ''} · In-app{a.channels.push ? ', push' : ''}
                      {a.channels.email ? ', email' : ''}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </AppPage>
    </>
  );
}
