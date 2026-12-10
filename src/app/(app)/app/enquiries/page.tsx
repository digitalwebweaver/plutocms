import type { Metadata, Route } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { AppBar, AppPage } from '@/components/app/app-shell';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/feedback';
import { getDb } from '@/db';
import { cn } from '@/lib/cn';
import { formatDateTime } from '@/lib/format';
import { requireArea } from '@/server/auth/session';
import { listEnquiries, MEMBER_STATUSES, statusCounts, type LeadStatus } from '@/server/services/enquiries';

export const metadata: Metadata = { title: 'Enquiries', robots: { index: false } };

type Props = { searchParams: Promise<{ status?: string }> };
const LABEL: Record<LeadStatus, string> = { new: 'New', contacted: 'Contacted', converted: 'Converted' };

/** FR-APP-014: the member's enquiry inbox. */
export default async function EnquiriesPage({ searchParams }: Props) {
  const actor = await requireArea('app');
  if (!actor.memberId) notFound();
  const sp = await searchParams;
  const status = (MEMBER_STATUSES.includes(sp.status as LeadStatus) ? sp.status : 'new') as LeadStatus;
  const db = getDb();
  const [rows, counts] = await Promise.all([
    listEnquiries(db, actor, actor.memberId, status),
    statusCounts(db, actor, actor.memberId),
  ]);

  return (
    <>
      <AppBar title="Enquiries" />
      <AppPage title="Enquiries" subtitle="People who contacted you from your page.">
        <nav aria-label="Enquiry status" className="mb-4">
          <ul className="inline-flex gap-1 rounded-full bg-brand-soft p-1">
            {MEMBER_STATUSES.map((s) => (
              <li key={s}>
                <Link
                  href={`/app/enquiries?status=${s}` as Route}
                  aria-current={s === status ? 'page' : undefined}
                  className={cn(
                    'inline-flex min-h-10 items-center gap-1.5 rounded-full px-4 text-sm font-bold',
                    s === status ? 'bg-surface text-brand shadow-sm' : 'text-muted hover:text-ink',
                  )}
                >
                  {LABEL[s]}
                  <span className="tabular-nums">{counts[s]}</span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        {rows.length === 0 ? (
          <Card className="max-w-3xl">
            <EmptyState
              icon="inbox"
              title={status === 'new' ? 'No new enquiries' : `No ${LABEL[status].toLowerCase()} enquiries`}
              description={
                status === 'new'
                  ? 'When someone sends you an enquiry from your page, it appears here.'
                  : undefined
              }
            />
          </Card>
        ) : (
          <ul className="flex max-w-3xl flex-col gap-2" aria-label="Enquiries">
            {rows.map((e) => (
              <li key={e.id}>
                <Link
                  href={`/app/enquiries/${e.id}` as Route}
                  className="flex items-start gap-3 rounded-card border border-line bg-surface p-4 transition-colors hover:border-brand"
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      'mt-2 size-2 flex-none rounded-full',
                      e.status === 'new' ? 'bg-accent' : 'bg-transparent',
                    )}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-3">
                      <span className="truncate font-bold text-ink">{e.name}</span>
                      <time className="flex-none text-[12.5px] text-muted tabular-nums">
                        {formatDateTime(e.createdAt)}
                      </time>
                    </span>
                    {e.service && (
                      <span className="block text-[13px] font-semibold text-brand">{e.service}</span>
                    )}
                    <span className="mt-0.5 line-clamp-2 block text-sm text-muted">{e.message}</span>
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
