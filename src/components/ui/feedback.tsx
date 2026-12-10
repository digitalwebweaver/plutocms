import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { Icon, type IconName } from './icon';

export function Spinner({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={cn('size-[1.1em] animate-spin', className)}>
      <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeOpacity=".25" strokeWidth="3" />
      <path d="M21 12a9 9 0 00-9-9" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

/** Loading placeholder. Size it to match the final content. */
export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cn('animate-pulse rounded-chip bg-line/70', className)} />;
}

/** Icon tile used by empty states, list rows and section heads (template `.tile`). */
export function Tile({
  icon,
  size = 'md',
  tone = 'brand',
}: {
  icon: IconName;
  size?: 'sm' | 'md' | 'lg';
  tone?: 'brand' | 'soft' | 'glass';
}) {
  const s = {
    sm: 'size-[38px] rounded-chip text-lg',
    md: 'size-[52px] rounded-[14px] text-2xl',
    lg: 'size-[68px] rounded-[20px] text-[32px]',
  }[size];
  const t = {
    brand: 'bg-grad text-white shadow-tile',
    soft: 'bg-brand-soft text-brand',
    glass: 'border border-white/20 bg-white/10 text-sky',
  }[tone];
  return (
    <span className={cn('inline-flex flex-none items-center justify-center', s, t)}>
      <Icon name={icon} />
    </span>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: IconName;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-10 text-center">
      <Tile icon={icon} tone="soft" />
      <p className="font-bold text-ink">{title}</p>
      {description && <p className="max-w-sm text-sm text-muted">{description}</p>}
      {action && <div className="mt-1">{action}</div>}
    </div>
  );
}
