import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { AppBar, AppPage } from '@/components/app/app-shell';
import { ReferrerBars, StatGrid, tapStats, WindowTabs } from '@/components/app/insights';
import { getDb } from '@/db';
import { requireArea } from '@/server/auth/session';
import { memberInsights, windowOf } from '@/server/services/insights';

export const metadata: Metadata = { title: 'Insights', robots: { index: false } };

type Props = { searchParams: Promise<{ days?: string }> };

/** FR-APP-012: the member's own page insights, last 7/30/90 days. */
export default async function InsightsPage({ searchParams }: Props) {
  const actor = await requireArea('app');
  if (!actor.memberId) notFound();
  const days = windowOf((await searchParams).days);
  const ins = await memberInsights(getDb(), actor, actor.memberId, days);
  return (
    <>
      <AppBar title="Insights" />
      <AppPage
        title="Insights"
        subtitle="How people found and used your page. No cookies or outside trackers."
      >
        <WindowTabs base="/app/insights" value={days} />
        <div className="flex max-w-5xl flex-col gap-5">
          <StatGrid
            stats={[
              { label: 'Page views', value: ins.totals.view, icon: 'eye' },
              { label: 'Visitors', value: ins.visitors, icon: 'users', hint: 'Counted once per day' },
              { label: 'Enquiries', value: ins.totals.enquiry, icon: 'inbox' },
              ...tapStats(ins.totals),
            ]}
          />
          <ReferrerBars referrers={ins.referrers} />
        </div>
      </AppPage>
    </>
  );
}
