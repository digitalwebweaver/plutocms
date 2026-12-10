import type { Metadata, Route } from 'next';
import Link from 'next/link';
import { AppBar, AppPage } from '@/components/app/app-shell';
import { membershipPill } from '@/components/app/member-status';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/feedback';
import { StatusPill } from '@/components/ui/pills';
import { StackTable } from '@/components/ui/stack-table';
import { getDb } from '@/db';
import { cn } from '@/lib/cn';
import { formatDate } from '@/lib/format';
import { requirePagePermission } from '@/server/auth/session';
import { listMembership, MEMBERSHIP_FILTERS, type MembershipFilter } from '@/server/services/membership';

export const metadata: Metadata = { title: 'Membership', robots: { index: false } };

type Props = { searchParams: Promise<{ filter?: string }> };

const LABEL: Record<MembershipFilter, string> = {
  '30': '30 days',
  '60': '60 days',
  '90': '90 days',
  expired: 'Expired',
  all: 'All',
};

/** FR-MSHIP-005: who is up for renewal, soonest first. */
export default async function MembershipPage({ searchParams }: Props) {
  const actor = await requirePagePermission('lt', 'membership.manage');
  const sp = await searchParams;
  const filter = (
    MEMBERSHIP_FILTERS.includes(sp.filter as MembershipFilter) ? sp.filter : '30'
  ) as MembershipFilter;
  const rows = await listMembership(getDb(), actor, filter);
  type Row = (typeof rows)[number];

  return (
    <>
      <AppBar title="Membership" back="/lt" />
      <AppPage
        title="Membership"
        subtitle="Expiry dates and renewals. Only the LT and each member see these dates."
      >
        <nav aria-label="Expiring within" className="-mx-4 mb-4 overflow-x-auto px-4 lg:mx-0 lg:px-0">
          <ul className="flex w-max gap-2">
            {MEMBERSHIP_FILTERS.map((f) => {
              const on = f === filter;
              return (
                <li key={f}>
                  <Link
                    href={`/lt/membership?filter=${f}` as Route}
                    aria-current={on ? 'page' : undefined}
                    className={cn(
                      'inline-flex min-h-10 items-center rounded-full border px-4 text-sm font-bold whitespace-nowrap',
                      on
                        ? 'border-brand bg-brand text-white'
                        : 'border-line-strong bg-surface text-muted hover:text-ink',
                    )}
                  >
                    {LABEL[f]}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        {rows.length === 0 ? (
          <Card>
            <EmptyState
              icon="calendar"
              title={filter === 'expired' ? 'No expired memberships' : 'Nobody to renew here'}
              description={
                filter === 'all'
                  ? 'Set expiry dates from each member’s Membership tab.'
                  : 'Try a longer window.'
              }
            />
          </Card>
        ) : (
          <StackTable<Row>
            caption="Memberships by expiry date"
            rows={rows}
            rowKey={(r) => r.id}
            columns={[
              {
                key: 'name',
                header: 'Member',
                primary: true,
                cell: (r) => (
                  <Link
                    href={`/lt/members/${r.id}?tab=membership` as Route}
                    className="font-bold text-ink hover:text-brand"
                  >
                    {r.name}
                    <span className="block text-[13px] font-medium text-muted">{r.businessName}</span>
                  </Link>
                ),
              },
              {
                key: 'expires',
                header: 'Expires',
                numeric: true,
                cell: (r) => (r.expiresOn ? formatDate(r.expiresOn) : 'Not set'),
              },
              {
                key: 'days',
                header: 'Days left',
                numeric: true,
                cell: (r) => (r.state ? r.state.daysLeft : '–'),
              },
              {
                key: 'status',
                header: 'Status',
                cell: (r) => (r.state ? <StatusPill status={membershipPill(r.state.status)} /> : '–'),
              },
            ]}
          />
        )}
      </AppPage>
    </>
  );
}
