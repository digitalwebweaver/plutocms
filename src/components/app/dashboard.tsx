import type { Route } from 'next';
import Link from 'next/link';
import { Card } from '@/components/ui/card';
import { Tile } from '@/components/ui/feedback';
import type { IconName } from '@/components/ui/icon';
import { cn } from '@/lib/cn';
import { formatDateTime } from '@/lib/format';
import type { failedEmails } from '@/server/services/audit-log';

/** Dashboard pieces shared by the LT (/lt) and Super Admin (/admin) dashboards. */

/** Live numbers (no cache), each linking to where the work is done. */
export function Count({
  href,
  icon,
  value,
  label,
  empty,
}: {
  href: string;
  icon: IconName;
  value: number;
  label: string;
  empty: string;
}) {
  return (
    <Link
      href={href as Route}
      className={cn(
        'flex items-start justify-between gap-3 rounded-card border bg-surface p-4 shadow-card transition-colors hover:border-brand',
        value ? 'border-accent' : 'border-line',
      )}
    >
      <span className="min-w-0">
        <span className="block text-[13px] font-bold text-muted">{label}</span>
        <span className="mt-1 block text-[32px] leading-none font-extrabold text-ink tabular-nums">
          {value}
        </span>
        <span className="mt-1.5 block text-[12.5px] text-muted">{value ? 'Open →' : empty}</span>
      </span>
      <Tile icon={icon} size="sm" tone={value ? 'brand' : 'soft'} />
    </Link>
  );
}

/** Failed and bounced emails of the last 30 days (FR-NOTIF-009). Nothing when there are none. */
export function FailedEmails({ emails }: { emails: Awaited<ReturnType<typeof failedEmails>> }) {
  if (!emails.length) return null;
  return (
    <Card>
      <h2 id="failed-emails" className="scroll-mt-24 text-lg font-extrabold text-ink">
        Emails not delivered
      </h2>
      <p className="mt-1 text-sm text-muted">
        Check the address with the member; bounced addresses get no more email.
      </p>
      <ul className="mt-3 flex flex-col divide-y divide-line" aria-label="Emails not delivered">
        {emails.slice(0, 8).map((e) => (
          <li key={e.id} className="py-2.5">
            <span className="flex justify-between gap-3">
              <span className="truncate font-bold text-ink">{e.name ?? e.to ?? 'Unknown'}</span>
              <time className="flex-none text-[12.5px] text-muted tabular-nums">{formatDateTime(e.at)}</time>
            </span>
            <span className="block text-[13px] text-muted">
              {e.status === 'bounced' ? 'Bounced' : 'Failed'} · {e.type.replace(/_/g, ' ')}
              {e.to && e.name ? ` · ${e.to}` : ''}
            </span>
            {e.error && (
              <span className="mt-0.5 line-clamp-1 block text-[12.5px] text-danger">{e.error}</span>
            )}
          </li>
        ))}
      </ul>
    </Card>
  );
}
