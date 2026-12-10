import type { Metadata, Route } from 'next';
import Link from 'next/link';
import { AppBar, AppPage } from '@/components/app/app-shell';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/feedback';
import { StatusPill } from '@/components/ui/pills';
import { getDb } from '@/db';
import { cn } from '@/lib/cn';
import { formatDateTime } from '@/lib/format';
import { requirePagePermission } from '@/server/auth/session';
import { listVisitors, VISITOR_STATUSES, type VisitorStatus } from '@/server/services/visitors';

export const metadata: Metadata = { title: 'Visitors', robots: { index: false } };

type Props = { searchParams: Promise<{ status?: string }> };
const LABEL: Record<VisitorStatus | 'open', string> = {
  open: 'Open',
  new: 'New',
  contacted: 'Contacted',
  visited: 'Visited',
  joined: 'Joined',
  closed: 'Closed',
};

/** FR-LT-004: visitor and join requests from the chapter site. */
export default async function VisitorsPage({ searchParams }: Props) {
  const actor = await requirePagePermission('lt', 'enquiry.visitor.manage');
  const sp = await searchParams;
  const filter = VISITOR_STATUSES.find((s) => s === sp.status);
  const all = await listVisitors(getDb(), actor);
  const open = (s: string) => s !== 'joined' && s !== 'closed';
  const rows = all.filter((r) => (filter ? r.status === filter : open(r.status)));
  const count = (s: VisitorStatus | 'open') =>
    all.filter((r) => (s === 'open' ? open(r.status) : r.status === s)).length;
  const tabs: (VisitorStatus | 'open')[] = ['open', ...VISITOR_STATUSES];
  return (
    <>
      <AppBar title="Visitors" back="/lt" />
      <AppPage title="Visitors" subtitle="People who asked to visit a meeting or join the chapter.">
        <nav aria-label="Request status" className="-mx-4 mb-4 overflow-x-auto px-4">
          <ul className="inline-flex gap-1 rounded-full bg-brand-soft p-1">
            {tabs.map((s) => {
              const on = (filter ?? 'open') === s;
              return (
                <li key={s}>
                  <Link
                    href={(s === 'open' ? '/lt/visitors' : `/lt/visitors?status=${s}`) as Route}
                    aria-current={on ? 'page' : undefined}
                    className={cn(
                      'inline-flex min-h-10 items-center gap-1.5 rounded-full px-4 text-sm font-bold whitespace-nowrap',
                      on ? 'bg-surface text-brand shadow-sm' : 'text-muted hover:text-ink',
                    )}
                  >
                    {LABEL[s]}
                    <span className="tabular-nums">{count(s)}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
        {rows.length === 0 ? (
          <Card className="max-w-3xl">
            <EmptyState
              icon="inbox"
              title={filter ? `No ${LABEL[filter].toLowerCase()} requests` : 'No open requests'}
              description="Requests from “Visit a meeting” and “Join the chapter” on the chapter site appear here."
            />
          </Card>
        ) : (
          <ul className="flex max-w-3xl flex-col gap-2" aria-label="Visitor requests">
            {rows.map((r) => (
              <li key={r.id}>
                <Link
                  href={`/lt/visitors/${r.id}` as Route}
                  className="flex items-start gap-3 rounded-card border border-line bg-surface p-4 transition-colors hover:border-brand"
                >
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-3">
                      <span className="truncate font-bold text-ink">{r.name}</span>
                      <time className="flex-none text-[12.5px] text-muted tabular-nums">
                        {formatDateTime(r.createdAt)}
                      </time>
                    </span>
                    <span className="mt-1 flex flex-wrap items-center gap-2 text-[13px]">
                      <StatusPill status={r.status as VisitorStatus} />
                      <span className="font-semibold text-brand">
                        {r.kind === 'join' ? 'Wants to join' : 'Visit'}
                      </span>
                      {r.business && <span className="text-muted">· {r.business}</span>}
                    </span>
                    <span className="mt-1 block text-[13px] text-muted">
                      {r.assignee ? `With ${r.assignee}` : 'Not assigned yet'}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </AppPage>
    </>
  );
}
