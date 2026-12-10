import Link from 'next/link';
import type { Route } from 'next';
import { Icon } from '@/components/ui/icon';

/** Profile completeness 0–100 with specific next steps (FR-APP-011). */
export function CompletenessMeter({
  percent,
  tips,
}: {
  percent: number;
  tips: { label: string; href: Route }[];
}) {
  const p = Math.round(Math.min(Math.max(percent, 0), 100));
  return (
    <div className="rounded-card border border-line bg-surface p-4">
      <div className="flex items-center justify-between">
        <p className="font-bold text-ink">Profile completeness</p>
        <p className="text-sm font-extrabold text-brand tabular-nums">{p}%</p>
      </div>
      <div
        role="progressbar"
        aria-label="Profile completeness"
        aria-valuenow={p}
        aria-valuemin={0}
        aria-valuemax={100}
        className="mt-3 h-2 overflow-hidden rounded-full bg-brand-soft"
      >
        <div
          className="h-full rounded-full bg-grad transition-[width] duration-500 ease-out"
          style={{ width: `${p}%` }}
        />
      </div>
      {tips.length > 0 && (
        <ul className="mt-3 flex flex-col">
          {tips.map((t) => (
            <li key={t.label}>
              <Link
                href={t.href}
                className="flex min-h-11 items-center gap-2 text-sm font-semibold text-brand hover:text-brand-2"
              >
                <Icon name="plus" className="text-base" />
                <span className="flex-1">{t.label}</span>
                <Icon name="chevR" className="text-subtle" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
