import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

/** Public-site section heading (template `.section-head`: gold-ruled label, H2, lead). */
export function SectionHead({
  label,
  title,
  lead,
  align = 'left',
  tone = 'light',
}: {
  label: string;
  title: ReactNode;
  lead?: string;
  align?: 'left' | 'center';
  tone?: 'light' | 'dark';
}) {
  const dark = tone === 'dark';
  return (
    <div className={cn('mb-8 max-w-[680px]', align === 'center' && 'mx-auto text-center')}>
      <p
        className={cn(
          'mb-3 inline-flex items-center gap-2.5 text-[13px] font-bold tracking-[.1em] uppercase',
          dark ? 'text-sky' : 'text-brand-2',
          'before:h-0.5 before:w-[22px] before:rounded-full before:bg-accent',
        )}
      >
        {label}
      </p>
      <h2
        className={cn(
          'mb-3.5 text-[clamp(28px,3.2vw,40px)] leading-[1.18] font-extrabold tracking-[-.025em]',
          dark ? 'text-white' : 'text-ink',
        )}
      >
        {title}
      </h2>
      {lead && (
        <p className={cn('text-[16.5px] leading-[1.75]', dark ? 'text-on-dark' : 'text-muted')}>{lead}</p>
      )}
    </div>
  );
}
