import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { Icon, type IconName } from './icon';

export function Card({ className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('rounded-card border border-line bg-surface p-5', className)} {...rest} />;
}

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-[28px] leading-tight font-extrabold tracking-tight text-ink">{title}</h1>
        {description && <p className="mt-1 text-muted">{description}</p>}
      </div>
      {actions && <div className="flex gap-2">{actions}</div>}
    </div>
  );
}

/** Inline SVG sparkline: no chart library (plan/11 §6). */
function Sparkline({ points }: { points: number[] }) {
  const max = Math.max(...points, 1);
  const step = 100 / Math.max(points.length - 1, 1);
  const d = points
    .map((p, i) => `${i ? 'L' : 'M'}${(i * step).toFixed(1)},${(30 - (p / max) * 28).toFixed(1)}`)
    .join('');
  return (
    <svg
      viewBox="0 0 100 32"
      preserveAspectRatio="none"
      aria-hidden="true"
      className="h-8 w-full text-brand-2"
    >
      <path d={d} fill="none" stroke="currentColor" strokeWidth="2" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

export function StatTile({
  label,
  value,
  icon,
  change,
  trend,
}: {
  label: string;
  value: string | number;
  icon?: IconName;
  /** e.g. +12% vs previous period */
  change?: number;
  trend?: number[];
}) {
  return (
    <Card className="flex flex-col gap-2 p-4">
      <div className="flex items-center gap-2 text-[13px] font-semibold text-muted">
        {icon && <Icon name={icon} className="text-base text-brand" />}
        {label}
      </div>
      <div className="flex items-baseline gap-2">
        <span className="text-[26px] leading-none font-extrabold text-ink tabular-nums">{value}</span>
        {change !== undefined && (
          <span className={cn('text-xs font-bold', change >= 0 ? 'text-success' : 'text-danger')}>
            {change >= 0 ? '+' : ''}
            {change}%
          </span>
        )}
      </div>
      {trend && <Sparkline points={trend} />}
    </Card>
  );
}
