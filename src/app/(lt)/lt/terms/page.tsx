import type { Metadata } from 'next';
import { AppBar, AppPage } from '@/components/app/app-shell';
import { Card } from '@/components/ui/card';
import { EmptyState, Tile } from '@/components/ui/feedback';
import { RoleBadge, StatusPill } from '@/components/ui/pills';
import { StackTable } from '@/components/ui/stack-table';
import { getDb } from '@/db';
import { ltRoles } from '@/db/schema';
import { addDays, daysBetween, formatDate, todayIn } from '@/lib/format';
import { requirePagePermission } from '@/server/auth/session';
import { eligibleMembers, listTerms, ROLE_TITLE, termRange } from '@/server/services/lt-terms';
import { getSetting } from '@/server/settings';
import { AddTermButton, EndTermButton } from './term-controls';

export const metadata: Metadata = { title: 'LT terms', robots: { index: false } };

/** LT term assignment (FR-LT-009): President and Super Admin only (ROLE-004). */
export default async function LtTermsPage() {
  const actor = await requirePagePermission('lt', 'lt_term.manage');
  const db = getDb();
  const today = todayIn();
  const [terms, people, months] = await Promise.all([
    listTerms(db, actor.chapterId, today),
    eligibleMembers(db, actor.chapterId),
    getSetting(db, actor.chapterId, 'teams', 'defaultTermMonths'),
  ]);
  const current = terms.filter((t) => t.status === 'current');
  const upcoming = terms.filter((t) => t.status === 'upcoming');
  const past = terms.filter((t) => t.status === 'ended');
  const defaults = { startsOn: today, endsOn: addDays(today, Math.round(months * 30.4) - 1) };

  return (
    <>
      <AppBar title="LT terms" back="/lt" />
      <AppPage
        title="Leadership team terms"
        subtitle="Who holds each LT role and when. Access starts and ends with these dates automatically."
      >
        <div className="mb-5 flex justify-end">
          <AddTermButton people={people} defaults={defaults} />
        </div>

        <h2 className="mb-3 text-[13px] font-bold text-muted">Current team</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {ltRoles.map((role) => {
            const holders = current.filter((t) => t.role === role);
            if (!holders.length) {
              return (
                <Card key={role} className="flex items-center gap-4 border-dashed">
                  <Tile icon="user" size="sm" tone="soft" />
                  <div className="min-w-0">
                    <p className="text-[13px] font-bold text-muted">{ROLE_TITLE[role]}</p>
                    <p className="text-sm text-muted">No one holds this role today.</p>
                  </div>
                </Card>
              );
            }
            return holders.map((t) => (
              <Card key={t.id} className="flex flex-col gap-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <RoleBadge lead>{ROLE_TITLE[t.role]}</RoleBadge>
                    <p className="mt-2 truncate text-lg font-bold text-ink">{t.name}</p>
                    {t.businessName && <p className="truncate text-sm text-muted">{t.businessName}</p>}
                  </div>
                  <EndTermButton termId={t.id} name={t.name} role={ROLE_TITLE[t.role]} />
                </div>
                <p className="text-sm text-muted">
                  {termRange(t.startsOn, t.endsOn)} ·{' '}
                  <span className="font-semibold text-ink tabular-nums">
                    {daysBetween(today, t.endsOn) + 1} days left
                  </span>
                </p>
              </Card>
            ));
          })}
        </div>

        <h2 className="mt-8 mb-3 text-[13px] font-bold text-muted">Upcoming</h2>
        {upcoming.length ? (
          <StackTable
            caption="Upcoming LT terms"
            rowKey={(t) => t.id}
            rows={upcoming}
            columns={[
              { key: 'name', header: 'Member', primary: true, cell: (t) => t.name },
              { key: 'role', header: 'Role', cell: (t) => ROLE_TITLE[t.role] },
              { key: 'from', header: 'Starts', numeric: true, cell: (t) => formatDate(t.startsOn) },
              { key: 'to', header: 'Ends', numeric: true, cell: (t) => formatDate(t.endsOn) },
              {
                key: 'x',
                header: '',
                cell: (t) => <EndTermButton termId={t.id} name={t.name} role={ROLE_TITLE[t.role]} upcoming />,
              },
            ]}
          />
        ) : (
          <Card>
            <EmptyState
              icon="calendar"
              title="No upcoming terms"
              description="Add next term’s team ahead of time."
            />
          </Card>
        )}

        {past.length > 0 && (
          <>
            <h2 className="mt-8 mb-3 text-[13px] font-bold text-muted">Past terms</h2>
            <StackTable
              caption="Past LT terms"
              rowKey={(t) => t.id}
              rows={past}
              columns={[
                { key: 'name', header: 'Member', primary: true, cell: (t) => t.name },
                { key: 'role', header: 'Role', cell: (t) => ROLE_TITLE[t.role] },
                { key: 'term', header: 'Term', numeric: true, cell: (t) => termRange(t.startsOn, t.endsOn) },
                { key: 's', header: 'Status', cell: () => <StatusPill status="ended" /> },
              ]}
            />
          </>
        )}
      </AppPage>
    </>
  );
}
