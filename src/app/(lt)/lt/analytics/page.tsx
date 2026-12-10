import type { Metadata, Route } from 'next';
import Link from 'next/link';
import { AppBar, AppPage } from '@/components/app/app-shell';
import { ReferrerBars, StatGrid, tapStats, WindowTabs } from '@/components/app/insights';
import { Card } from '@/components/ui/card';
import { getDb } from '@/db';
import { cn } from '@/lib/cn';
import { requirePagePermission } from '@/server/auth/session';
import { chapterAnalytics, windowOf } from '@/server/services/insights';

export const metadata: Metadata = { title: 'Chapter analytics', robots: { index: false } };

type Props = { searchParams: Promise<{ days?: string }> };

/** FR-LT-006: chapter-wide totals, top pages, completeness and pages that need work. */
export default async function AnalyticsPage({ searchParams }: Props) {
  const actor = await requirePagePermission('lt', 'analytics.chapter');
  const days = windowOf((await searchParams).days);
  const a = await chapterAnalytics(getDb(), actor, days);
  const taps = tapStats(a.totals).reduce((n, s) => n + s.value, 0);
  return (
    <>
      <AppBar title="Analytics" back="/lt" />
      <AppPage title="Chapter analytics" subtitle="Visits to member pages and what visitors did.">
        <WindowTabs base="/lt/analytics" value={days} />
        <div className="flex max-w-6xl flex-col gap-5">
          <StatGrid
            stats={[
              { label: 'Page views', value: a.totals.view, icon: 'eye' },
              { label: 'Enquiries generated', value: a.enquiries, icon: 'inbox' },
              { label: 'Visitors', value: a.visitors, icon: 'users', hint: 'Counted once per day' },
              { label: 'Calls, WhatsApp and other taps', value: taps, icon: 'phone' },
            ]}
          />
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 lg:items-start">
            <Card>
              <h2 className="text-lg font-extrabold text-ink">Top member pages</h2>
              {a.topPages.length === 0 ? (
                <p className="mt-3 text-sm text-muted">No page views in this period yet.</p>
              ) : (
                <ol className="mt-3 flex flex-col divide-y divide-line" aria-label="Top member pages">
                  {a.topPages.map((m, i) => (
                    <li key={m.id} className="flex items-center gap-3 py-2.5">
                      <span className="w-6 text-sm font-bold text-muted tabular-nums">{i + 1}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-bold text-ink">{m.businessName}</span>
                        <span className="block truncate text-[13px] text-muted">{m.name}</span>
                      </span>
                      <span className="text-sm font-bold text-ink tabular-nums">{m.views}</span>
                    </li>
                  ))}
                </ol>
              )}
            </Card>
            <ReferrerBars referrers={a.referrers} />
          </div>
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 lg:items-start">
            <Card>
              <h2 className="text-lg font-extrabold text-ink">Most complete pages</h2>
              <ol className="mt-3 flex flex-col gap-2.5" aria-label="Completeness leaderboard">
                {a.leaderboard.map((m) => (
                  <li key={m.id}>
                    <div className="flex justify-between gap-3 text-sm">
                      <span className="truncate font-semibold text-ink">{m.businessName}</span>
                      <span className="text-muted tabular-nums">{m.completeness}%</span>
                    </div>
                    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-brand-soft" aria-hidden="true">
                      <div
                        className={cn(
                          'h-full rounded-full',
                          m.completeness >= 100 ? 'bg-success' : 'bg-grad',
                        )}
                        style={{ width: `${Math.max(m.completeness, 2)}%` }}
                      />
                    </div>
                  </li>
                ))}
              </ol>
            </Card>
            <Card>
              <h2 className="text-lg font-extrabold text-ink">Pages that need work</h2>
              {a.needsWork.length === 0 ? (
                <p className="mt-3 text-sm text-muted">Every member page is complete and live.</p>
              ) : (
                <ul className="mt-3 flex flex-col divide-y divide-line" aria-label="Pages that need work">
                  {a.needsWork.map((m) => (
                    <li key={m.id}>
                      <Link
                        href={`/lt/members/${m.id}/page` as Route}
                        className="flex items-center justify-between gap-3 py-2.5 hover:text-brand"
                      >
                        <span className="min-w-0">
                          <span className="block truncate font-bold text-ink">{m.businessName}</span>
                          <span className="block text-[13px] text-muted">
                            {m.publishedAt ? 'Live' : 'Not published'} · {m.completeness}% complete
                          </span>
                        </span>
                        <span aria-hidden="true" className="text-muted">
                          →
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>
        </div>
      </AppPage>
    </>
  );
}
