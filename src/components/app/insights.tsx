import type { Route } from 'next';
import Link from 'next/link';
import { Card } from '@/components/ui/card';
import { Tile } from '@/components/ui/feedback';
import type { IconName } from '@/components/ui/icon';
import { cn } from '@/lib/cn';

/** 7 / 30 / 90 days as links (works without JS; the window is in the URL). */
export function WindowTabs({ base, value }: { base: string; value: number }) {
  return (
    <nav aria-label="Period" className="mb-5">
      <ul className="inline-flex gap-1 rounded-full bg-brand-soft p-1">
        {[7, 30, 90].map((d) => (
          <li key={d}>
            <Link
              href={`${base}?days=${d}` as Route}
              aria-current={d === value ? 'page' : undefined}
              className={cn(
                'inline-flex min-h-10 items-center rounded-full px-4 text-sm font-bold',
                d === value ? 'bg-surface text-brand shadow-sm' : 'text-muted hover:text-ink',
              )}
            >
              {d} days
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export type Stat = { label: string; value: number; icon: IconName; hint?: string };

/** Headline numbers; with more than four, the first two are larger. */
export function StatGrid({ stats }: { stats: Stat[] }) {
  const featured = stats.length > 4 ? 2 : 0;
  return (
    <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="Totals">
      {stats.map((s, i) => (
        <li
          key={s.label}
          className={cn(
            'rounded-card border border-line bg-surface p-4 shadow-card',
            i < featured && 'lg:col-span-2',
          )}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[13px] font-bold text-muted">{s.label}</p>
              <p
                className={cn(
                  'mt-1 font-extrabold tracking-tight text-ink tabular-nums',
                  i < featured || !featured ? 'text-[34px] leading-none' : 'text-2xl leading-none',
                )}
              >
                {s.value.toLocaleString('en-IN')}
              </p>
              {s.hint && <p className="mt-1.5 text-[12.5px] text-muted">{s.hint}</p>}
            </div>
            <Tile icon={s.icon} size="sm" tone="soft" />
          </div>
        </li>
      ))}
    </ul>
  );
}

const REF_LABEL: Record<string, string> = {
  direct: 'Direct or shared link',
  search: 'Search engines',
  social: 'Social and WhatsApp',
  ai: 'AI assistants',
  chapter: 'Chapter website',
  other: 'Other websites',
};

/** FR-APP-012 top traffic sources, by category only (never full URLs). */
export function ReferrerBars({ referrers }: { referrers: { category: string; views: number }[] }) {
  const total = referrers.reduce((a, r) => a + r.views, 0);
  return (
    <Card>
      <h2 className="text-lg font-extrabold text-ink">Where visitors came from</h2>
      {total === 0 ? (
        <p className="mt-3 text-sm text-muted">No visits in this period yet.</p>
      ) : (
        <ul className="mt-4 flex flex-col gap-3" aria-label="Traffic sources">
          {referrers.map((r) => {
            const pct = Math.round((r.views / total) * 100);
            return (
              <li key={r.category}>
                <div className="flex justify-between gap-3 text-sm">
                  <span className="font-semibold text-ink">{REF_LABEL[r.category] ?? r.category}</span>
                  <span className="text-muted tabular-nums">
                    {r.views} · {pct}%
                  </span>
                </div>
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-brand-soft" aria-hidden="true">
                  <div className="h-full rounded-full bg-grad" style={{ width: `${Math.max(pct, 2)}%` }} />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

export const tapStats = (t: Record<string, number>): Stat[] => [
  { label: 'Calls', value: t.call ?? 0, icon: 'phone' },
  { label: 'WhatsApp', value: t.whatsapp ?? 0, icon: 'whatsapp' },
  { label: 'Emails shown', value: t.email ?? 0, icon: 'mail' },
  { label: 'Directions', value: t.directions ?? 0, icon: 'pin' },
  { label: 'Contact saves', value: t.vcard ?? 0, icon: 'user' },
  { label: 'Shares', value: t.share ?? 0, icon: 'share' },
];
