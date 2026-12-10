import type { Metadata, Route } from 'next';
import Link from 'next/link';
import { AppBar, AppPage } from '@/components/app/app-shell';
import { buttonClass } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/feedback';
import { Icon } from '@/components/ui/icon';
import { StatusPill } from '@/components/ui/pills';
import { memberPill } from '@/components/app/member-status';
import { StackTable } from '@/components/ui/stack-table';
import { getDb } from '@/db';
import { cn } from '@/lib/cn';
import { requirePagePermission } from '@/server/auth/session';
import {
  listMembers,
  memberCounts,
  type MemberSort,
  type MemberStatusFilter,
} from '@/server/services/members';
import { MemberSearch } from './member-search';

export const metadata: Metadata = { title: 'Members', robots: { index: false } };

type Props = { searchParams: Promise<{ q?: string; status?: string; sort?: string }> };

const FILTERS: { key: MemberStatusFilter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'active', label: 'Active' },
  { key: 'invited', label: 'Invite pending' },
  { key: 'on_hold', label: 'On hold' },
  { key: 'suspended', label: 'Suspended' },
  { key: 'deactivated', label: 'Deactivated' },
];
const SORTS: MemberSort[] = ['name', 'business', 'registered', 'completeness'];

/** LT member list (FR-MEM-004): search, status filter, sort. Server-rendered, works without JS. */
export default async function MembersPage({ searchParams }: Props) {
  const actor = await requirePagePermission('lt', 'profile.edit.any');
  const sp = await searchParams;
  const status = (FILTERS.some((f) => f.key === sp.status) ? sp.status : 'all') as MemberStatusFilter;
  const sort = (SORTS.includes(sp.sort as MemberSort) ? sp.sort : 'name') as MemberSort;
  const q = (sp.q ?? '').slice(0, 100);
  const db = getDb();
  const [rows, counts] = await Promise.all([
    listMembers(db, actor.chapterId, { q, status, sort }),
    memberCounts(db, actor.chapterId),
  ]);
  const href = (patch: Record<string, string>) => {
    const p = new URLSearchParams({
      ...(q && { q }),
      ...(status !== 'all' && { status }),
      ...(sort !== 'name' && { sort }),
      ...patch,
    });
    for (const [k, v] of [...p.entries()])
      if (!v || (k === 'status' && v === 'all') || (k === 'sort' && v === 'name')) p.delete(k);
    return `/lt/members${p.size ? `?${p}` : ''}` as Route;
  };

  return (
    <>
      <AppBar title="Members" back="/lt" />
      <AppPage title="Members" subtitle={`${counts.all} in the chapter`}>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <MemberSearch q={q} sort={sort} />
          <div className="flex flex-wrap gap-2">
            <Link href="/lt/categories" className={buttonClass('secondary', 'sm')}>
              Categories
            </Link>
            <Link href="/lt/members/import" className={buttonClass('secondary', 'sm')}>
              Import
            </Link>
            <Link href="/lt/members/new" className={buttonClass('primary', 'sm')}>
              <Icon name="plus" /> Add member
            </Link>
          </div>
        </div>

        <nav aria-label="Filter by status" className="-mx-4 mb-4 overflow-x-auto px-4 lg:mx-0 lg:px-0">
          <ul className="flex w-max gap-2">
            {FILTERS.map((f) => {
              const on = f.key === status;
              return (
                <li key={f.key}>
                  <Link
                    href={href({ status: f.key })}
                    aria-current={on ? 'page' : undefined}
                    className={cn(
                      'inline-flex min-h-10 items-center gap-2 rounded-full border px-4 text-sm font-bold whitespace-nowrap',
                      on
                        ? 'border-brand bg-brand text-white'
                        : 'border-line-strong bg-surface text-muted hover:text-ink',
                    )}
                  >
                    {f.label}
                    <span className={cn('tabular-nums', on ? 'text-on-dark' : 'text-subtle')}>
                      {counts[f.key]}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        {rows.length === 0 ? (
          <Card>
            <EmptyState
              icon="users"
              title={q || status !== 'all' ? 'No members match' : 'No members yet'}
              description={
                q || status !== 'all'
                  ? 'Try a different search or filter.'
                  : 'Add the first member to get started.'
              }
              action={
                q || status !== 'all' ? (
                  <Link href="/lt/members" className={buttonClass('secondary', 'sm')}>
                    Clear filters
                  </Link>
                ) : undefined
              }
            />
          </Card>
        ) : (
          <StackTable
            caption="Members"
            rowKey={(r) => r.id}
            rows={rows}
            columns={[
              {
                key: 'name',
                header: 'Member',
                primary: true,
                cell: (r) => (
                  <Link
                    href={`/lt/members/${r.id}` as Route}
                    className="flex items-center gap-3 hover:text-brand-2"
                  >
                    <span className="inline-flex size-9 flex-none items-center justify-center rounded-full bg-brand-soft font-bold text-brand">
                      {r.name.replace(/^Dr\.\s*/, '').charAt(0)}
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate font-semibold">{r.name}</span>
                      <span className="block truncate text-[13px] font-normal text-muted">{r.email}</span>
                    </span>
                  </Link>
                ),
              },
              { key: 'biz', header: 'Business', cell: (r) => r.businessName },
              { key: 'cat', header: 'Category', cell: (r) => r.category ?? '—' },
              {
                key: 'status',
                header: 'Status',
                cell: (r) => <StatusPill status={memberPill(r.status, r.accountStatus)} />,
              },
              { key: 'done', header: 'Profile', numeric: true, cell: (r) => `${r.completeness}%` },
            ]}
          />
        )}
      </AppPage>
    </>
  );
}
