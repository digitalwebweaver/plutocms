import type { Metadata, Route } from 'next';
import Link from 'next/link';
import { AppBar, AppPage } from '@/components/app/app-shell';
import { AuditList } from '@/components/app/audit-list';
import { Count, FailedEmails } from '@/components/app/dashboard';
import { LogoutButton } from '@/components/app/logout-button';
import { greeting } from '@/components/app/nav';
import { Card } from '@/components/ui/card';
import { ListGroup, ListRow } from '@/components/ui/list-group';
import { RoleBadge } from '@/components/ui/pills';
import { getDb } from '@/db';
import { formatDate } from '@/lib/format';
import { roleLabel } from '@/server/auth/actor';
import { requireArea } from '@/server/auth/session';
import { hasPermission } from '@/server/rbac/require';
import { pendingCount } from '@/server/services/approvals';
import { failedEmails, pastGrace, recentActivity } from '@/server/services/audit-log';
import { expiringCount } from '@/server/services/membership';
import { newVisitorCount } from '@/server/services/visitors';

export const metadata: Metadata = { title: 'Leadership team', robots: { index: false } };

/** LT dashboard (FR-LT-007, FR-NOTIF-009, D68): what needs attention now, recent activity, every LT tool. */
export default async function LtHome() {
  const actor = await requireArea('lt');
  const db = getDb();
  const [canManageTerms, canEditHome, canAudit, expiring, waiting, visitors, failed, grace] =
    await Promise.all([
      hasPermission(db, actor, 'lt_term.manage'),
      hasPermission(db, actor, 'chapter_home.edit'),
      hasPermission(db, actor, 'audit.view'),
      expiringCount(db, actor.chapterId),
      pendingCount(db, actor),
      newVisitorCount(db, actor.chapterId),
      failedEmails(db, actor.chapterId),
      pastGrace(db, actor.chapterId),
    ]);
  const activity = canAudit ? await recentActivity(db, actor, 6) : [];
  const first = actor.name.replace(/^Dr\.\s*/, '').split(' ')[0];
  return (
    <>
      <AppBar title="Chapter" actions={<LogoutButton />} />
      <AppPage title={`${greeting()}, ${first}`} subtitle={`${roleLabel(actor)} · LVB Pluto`}>
        <div className="flex max-w-6xl flex-col gap-5">
          <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="Needs attention">
            <li>
              <Count
                href="/lt/approvals"
                icon="check"
                value={waiting}
                label="Approvals waiting"
                empty="All clear"
              />
            </li>
            <li>
              <Count
                href="/lt/membership?filter=30"
                icon="calendar"
                value={expiring}
                label="Expiring soon"
                empty="No renewals due"
              />
            </li>
            <li>
              <Count
                href="/lt/visitors?status=new"
                icon="handshake"
                value={visitors}
                label="New visitors"
                empty="No new requests"
              />
            </li>
            <li>
              <Count
                href="/lt#failed-emails"
                icon="mail"
                value={failed.length}
                label="Emails not delivered"
                empty="Last 30 days"
              />
            </li>
          </ul>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1.3fr_1fr] lg:items-start">
            <div className="flex flex-col gap-5">
              {grace.length > 0 && (
                <Card>
                  <h2 className="text-lg font-extrabold text-ink">Past the grace period</h2>
                  <p className="mt-1 text-sm text-muted">
                    These memberships expired and the grace period is over. Renew them, or put them on hold or
                    deactivate them.
                  </p>
                  <ul className="mt-3 flex flex-col divide-y divide-line" aria-label="Past the grace period">
                    {grace.map((m) => (
                      <li key={m.id}>
                        <Link
                          href={`/lt/members/${m.id}` as Route}
                          className="flex items-center justify-between gap-3 py-2.5 hover:text-brand"
                        >
                          <span className="min-w-0">
                            <span className="block truncate font-bold text-ink">{m.business}</span>
                            <span className="block text-[13px] text-muted">
                              {m.name} · expired {m.expiresOn ? formatDate(m.expiresOn) : ''}
                            </span>
                          </span>
                          <span aria-hidden="true" className="text-muted">
                            →
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </Card>
              )}
              <FailedEmails emails={failed} />
              {canAudit && (
                <section aria-labelledby="activity-h" className="flex flex-col gap-3">
                  <div className="flex items-baseline justify-between gap-3">
                    <h2 id="activity-h" className="text-lg font-extrabold text-ink">
                      Recent activity
                    </h2>
                    <Link href="/lt/audit" className="text-sm font-bold text-brand-2 hover:underline">
                      Audit log →
                    </Link>
                  </div>
                  {activity.length ? (
                    <AuditList entries={activity} label="Recent activity" />
                  ) : (
                    <Card>
                      <p className="text-sm text-muted">Nothing yet.</p>
                    </Card>
                  )}
                </section>
              )}
            </div>

            <div className="flex flex-col gap-4">
              <Card className="flex items-center justify-between gap-3">
                <span className="text-[13px] font-bold text-muted">Your role this term</span>
                <RoleBadge lead>{roleLabel(actor)}</RoleBadge>
              </Card>
              <ListGroup title="Chapter">
                <ListRow
                  icon="check"
                  label="Approvals"
                  description={waiting ? `${waiting} waiting` : 'Nothing waiting'}
                  href="/lt/approvals"
                />
                <ListRow
                  icon="handshake"
                  label="Visitors"
                  description={visitors ? `${visitors} new` : 'Visit and join requests'}
                  href="/lt/visitors"
                />
                <ListRow
                  icon="chart"
                  label="Analytics"
                  description="Page views, enquiries and pages that need work"
                  href="/lt/analytics"
                />
                <ListRow
                  icon="bell"
                  label="Announcements"
                  description="Send a notice to every member"
                  href="/lt/announcements"
                />
                <ListRow
                  icon="users"
                  label="Members"
                  description="Add, find and manage members"
                  href="/lt/members"
                />
                <ListRow
                  icon="calendar"
                  label="Membership"
                  description={expiring ? `${expiring} expiring soon` : 'Expiry dates and renewals'}
                  href="/lt/membership"
                />
                <ListRow
                  icon="handshake"
                  label="Chapter teams"
                  description="Leads and members per term, shown as badges"
                  href="/lt/teams"
                />
                <ListRow
                  icon="grid"
                  label="Categories"
                  description="Business categories for members and the directory"
                  href="/lt/categories"
                />
                {canEditHome && (
                  <ListRow
                    icon="home"
                    label="Chapter page"
                    description="Edit the words on the chapter home page"
                    href="/lt/chapter"
                  />
                )}
                {canManageTerms && (
                  <ListRow
                    icon="award"
                    label="LT terms"
                    description="Who holds each LT role and when"
                    href="/lt/terms"
                  />
                )}
                {canAudit && (
                  <ListRow
                    icon="list"
                    label="Audit log"
                    description="Who did what, and when"
                    href="/lt/audit"
                  />
                )}
              </ListGroup>
            </div>
          </div>
        </div>
      </AppPage>
    </>
  );
}
