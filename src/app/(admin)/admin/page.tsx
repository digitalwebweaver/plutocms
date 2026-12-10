import type { Metadata, Route } from 'next';
import Link from 'next/link';
import { AppBar, AppPage } from '@/components/app/app-shell';
import { AuditList } from '@/components/app/audit-list';
import { Count, FailedEmails } from '@/components/app/dashboard';
import { LogoutButton } from '@/components/app/logout-button';
import { greeting } from '@/components/app/nav';
import { TwoFactorSetting } from '@/components/app/two-factor-setting';
import { Card } from '@/components/ui/card';
import { ListGroup, ListRow } from '@/components/ui/list-group';
import { getDb } from '@/db';
import { cn } from '@/lib/cn';
import { formatDateTime } from '@/lib/format';
import { requireArea } from '@/server/auth/session';
import { pendingCount } from '@/server/services/approvals';
import { failedEmails, recentActivity } from '@/server/services/audit-log';
import { memberCounts } from '@/server/services/members';
import { systemHealth } from '@/server/services/system-health';
import { newVisitorCount } from '@/server/services/visitors';
import { getSetting } from '@/server/settings';
import { SETTING_GROUPS } from '@/server/settings/groups';

export const metadata: Metadata = { title: 'Super Admin', robots: { index: false } };

function HealthRow({ label, ok, detail }: { label: string; ok: boolean; detail: string }) {
  return (
    <li className="flex items-center justify-between gap-3 py-2.5">
      <span className="flex items-center gap-2.5 font-semibold text-ink">
        <span aria-hidden="true" className={cn('size-2.5 rounded-full', ok ? 'bg-success' : 'bg-danger')} />
        {label}
      </span>
      <span className={cn('text-right text-[13px]', ok ? 'text-muted' : 'font-bold text-danger')}>
        {detail}
      </span>
    </li>
  );
}

/**
 * Super Admin dashboard (FR-SET-015): system health, failed emails, approvals, member totals, recent
 * activity and every settings group. The LT panel is one tap away ("Chapter" tab).
 */
export default async function AdminHome() {
  const actor = await requireArea('admin');
  const db = getDb();
  const [health, waiting, failed, visitors, members, activity, twoFactorRequired, maintenance] =
    await Promise.all([
      systemHealth(db),
      pendingCount(db, actor),
      failedEmails(db, actor.chapterId),
      newVisitorCount(db, actor.chapterId),
      memberCounts(db, actor.chapterId),
      recentActivity(db, actor, 6),
      getSetting(db, actor.chapterId, 'access', 'ltTwoFactorRequired'),
      getSetting(db, actor.chapterId, 'data', 'maintenanceMode'),
    ]);
  const totals: [string, number][] = [
    ['Active', members.active],
    ['On hold', members.on_hold],
    ['Suspended', members.suspended],
    ['Deactivated', members.deactivated],
    ['Invite pending', members.invited],
  ];
  return (
    <>
      <AppBar title="Dashboard" actions={<LogoutButton />} />
      <AppPage title={`${greeting()}, ${actor.name.split(' ')[0]}`} subtitle="Super Admin · LVB Pluto">
        <div className="flex max-w-6xl flex-col gap-5">
          {maintenance && (
            <Link
              href="/admin/settings/data"
              className="flex items-center justify-between gap-3 rounded-card border border-accent bg-accent-soft px-4 py-3 font-semibold text-ink"
            >
              Maintenance mode is on: the public site shows the maintenance message.
              <span className="flex-none text-brand">Change →</span>
            </Link>
          )}
          <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="At a glance">
            <li>
              <Count
                href="/lt/members"
                icon="users"
                value={members.active}
                label="Active members"
                empty="None yet"
              />
            </li>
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
                href="/admin#failed-emails"
                icon="mail"
                value={failed.length}
                label="Emails not delivered"
                empty="Last 30 days"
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
          </ul>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1.3fr_1fr] lg:items-start">
            <div className="flex flex-col gap-5">
              <FailedEmails emails={failed} />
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
            </div>

            <div className="flex flex-col gap-4">
              <Card>
                <h2 className="text-lg font-extrabold text-ink">System health</h2>
                <ul className="mt-2 flex flex-col divide-y divide-line" aria-label="System health">
                  <HealthRow
                    label="Database"
                    ok={health.db === 'ok'}
                    detail={health.db === 'ok' ? 'OK' : 'Down'}
                  />
                  <HealthRow
                    label="Redis"
                    ok={health.redis === 'ok'}
                    detail={health.redis === 'ok' ? 'OK' : 'Down'}
                  />
                  <HealthRow
                    label="Worker"
                    ok={health.worker === 'ok'}
                    detail={health.worker === 'ok' ? 'OK' : 'Down: emails and daily jobs are waiting'}
                  />
                  <HealthRow
                    label="Last backup"
                    ok={!!health.lastBackupAt}
                    detail={
                      health.lastBackupAt
                        ? formatDateTime(health.lastBackupAt)
                        : 'None yet (set up on the server)'
                    }
                  />
                </ul>
              </Card>
              <Card>
                <h2 className="text-lg font-extrabold text-ink">Members</h2>
                <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-2" aria-label="Member totals">
                  {totals.map(([k, v]) => (
                    <div
                      key={k}
                      className="flex items-baseline justify-between gap-2 border-b border-line py-1.5"
                    >
                      <dt className="text-[13.5px] text-muted">{k}</dt>
                      <dd className="font-extrabold text-ink tabular-nums">{v}</dd>
                    </div>
                  ))}
                </dl>
              </Card>
              <ListGroup title="Settings">
                {SETTING_GROUPS.map((g) => (
                  <ListRow
                    key={g.id}
                    icon={g.icon}
                    label={g.title}
                    href={`/admin/settings/${g.id}` as Route}
                  />
                ))}
                <ListRow icon="edit" label="Email templates" href={'/admin/settings/emails' as Route} />
              </ListGroup>
              <Card className="flex flex-col gap-2">
                <p className="text-[13px] font-bold text-muted">Security</p>
                <TwoFactorSetting required={twoFactorRequired} />
              </Card>
            </div>
          </div>
        </div>
      </AppPage>
    </>
  );
}
