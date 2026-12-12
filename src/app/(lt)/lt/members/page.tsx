import type { Metadata, Route } from 'next';
import Link from 'next/link';
import { AppBar, AppPage } from '@/components/app/app-shell';
import { InviteLinkButton } from '@/components/app/invite-link';
import { buttonClass } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/feedback';
import { Icon } from '@/components/ui/icon';
import { StatusPill, type Status } from '@/components/ui/pills';
import { memberPill } from '@/components/app/member-status';
import { StackTable } from '@/components/ui/stack-table';
import { getDb } from '@/db';
import { cn } from '@/lib/cn';
import { requirePagePermission } from '@/server/auth/session';
import {
  listMembers,
  memberCounts,
  setupStage,
  SETUP_MIN_COMPLETE,
  type MemberSort,
  type MemberStatusFilter,
  type SetupStage,
} from '@/server/services/members';
import { MemberSearch } from './member-search';

export const metadata: Metadata = { title: 'Members', robots: { index: false } };

type Props = { searchParams: Promise<{ q?: string; status?: string; sort?: string; setup?: string }> };

/** Onboarding stages (owner request 2026-12-12): who still needs a nudge to get their page going. */
const SETUP: { key: SetupStage; label: string; pill: Status }[] = [
  { key: 'not_joined', label: 'Not joined yet', pill: 'invited' },
  { key: 'unpublished', label: 'Page not live', pill: 'draft' },
  { key: 'incomplete', label: `Page under ${SETUP_MIN_COMPLETE}%`, pill: 'expiring' },
  { key: 'ready', label: 'Ready', pill: 'published' },
];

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
  const setup = SETUP.find((f) => f.key === sp.setup)?.key;
  const db = getDb();
  const [listed, counts] = await Promise.all([
    listMembers(db, actor.chapterId, { q, status, sort }),
    memberCounts(db, actor.chapterId),
  ]);
  const staged = listed.map((r) => ({ ...r, stage: setupStage(r) }));
  const setupCounts = Object.fromEntries(
    SETUP.map((f) => [f.key, staged.filter((r) => r.stage === f.key).length]),
  ) as Record<SetupStage, number>;
  // ponytail: filtered in memory; a chapter has ~30–60 members.
  const rows = setup ? staged.filter((r) => r.stage === setup) : staged;
  const href = (patch: Record<string, string>) => {
    const p = new URLSearchParams({
      ...(q && { q }),
      ...(status !== 'all' && { status }),
      ...(sort !== 'name' && { sort }),
      ...(setup && { setup }),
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

        <nav aria-label="Filter by setup" className="-mx-4 mb-4 overflow-x-auto px-4 lg:mx-0 lg:px-0">
          <ul className="flex w-max items-center gap-2">
            <li className="pr-1 text-[13px] font-bold text-muted">Setup</li>
            {[
              { key: '', label: 'Any', n: staged.length },
              ...SETUP.map((f) => ({ ...f, n: setupCounts[f.key] })),
            ].map((f) => {
              const on = (setup ?? '') === f.key;
              return (
                <li key={f.key || 'any'}>
                  <Link
                    href={href({ setup: f.key })}
                    aria-current={on ? 'page' : undefined}
                    className={cn(
                      'inline-flex min-h-9 items-center gap-2 rounded-full border px-3.5 text-[13px] font-bold whitespace-nowrap',
                      on
                        ? 'border-brand-2 bg-brand-soft text-brand'
                        : 'border-line bg-surface text-muted hover:text-ink',
                    )}
                  >
                    {f.label}
                    <span className="text-subtle tabular-nums">{f.n}</span>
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
              title={q || status !== 'all' || setup ? 'No members match' : 'No members yet'}
              description={
                q || status !== 'all' || setup
                  ? 'Try a different search or filter.'
                  : 'Add the first member to get started.'
              }
              action={
                q || status !== 'all' || setup ? (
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
              {
                key: 'setup',
                header: 'Setup',
                cell: (r) => {
                  const st = SETUP.find((f) => f.key === r.stage);
                  if (!st) return <span className="text-subtle">—</span>;
                  return (
                    <span className="flex flex-wrap items-center gap-2">
                      <StatusPill status={st.pill}>{st.label}</StatusPill>
                      {r.stage !== 'not_joined' && (
                        <span className="text-[13px] text-muted tabular-nums">{r.completeness}%</span>
                      )}
                      {r.stage === 'not_joined' && <InviteLinkButton memberId={r.id} label="Invite link" />}
                    </span>
                  );
                },
              },
            ]}
          />
        )}
      </AppPage>
    </>
  );
}
