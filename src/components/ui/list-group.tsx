import Link from 'next/link';
import type { Route } from 'next';
import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { Icon, type IconName } from './icon';

/** Grouped list, like native settings screens (plan/11 §4 Profile). */
export function ListGroup({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      {title && <h2 className="px-1 text-[13px] font-bold text-muted">{title}</h2>}
      <ul className="divide-y divide-line overflow-hidden rounded-card border border-line bg-surface">
        {children}
      </ul>
    </section>
  );
}

type ListRowProps = {
  label: string;
  description?: string;
  icon?: IconName;
  value?: ReactNode;
  href?: Route;
  onClick?: () => void;
  destructive?: boolean;
  /** Control on the right (e.g. a Switch); replaces the chevron. */
  trailing?: ReactNode;
};

export function ListRow({
  label,
  description,
  icon,
  value,
  href,
  onClick,
  destructive,
  trailing,
}: ListRowProps) {
  const inner = (
    <>
      {icon && (
        <span
          className={cn(
            'inline-flex size-9 flex-none items-center justify-center rounded-chip text-lg',
            destructive ? 'bg-danger-soft text-danger' : 'bg-brand-soft text-brand',
          )}
        >
          <Icon name={icon} />
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className={cn('block font-semibold', destructive ? 'text-danger' : 'text-ink')}>{label}</span>
        {description && <span className="block truncate text-[13px] text-muted">{description}</span>}
      </span>
      {value && <span className="text-sm text-muted">{value}</span>}
      {trailing ??
        ((href || onClick) && !destructive && <Icon name="chevR" className="text-lg text-subtle" />)}
    </>
  );
  const cls = 'flex min-h-14 w-full items-center gap-3 px-4 py-2.5 text-left';
  const interactive = 'transition-colors hover:bg-tint active:bg-brand-soft';
  return (
    <li>
      {href ? (
        <Link href={href} className={cn(cls, interactive)}>
          {inner}
        </Link>
      ) : onClick ? (
        <button type="button" onClick={onClick} className={cn(cls, interactive)}>
          {inner}
        </button>
      ) : (
        <div className={cls}>{inner}</div>
      )}
    </li>
  );
}
