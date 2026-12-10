'use client';

import type { InputHTMLAttributes } from 'react';
import { cn } from '@/lib/cn';

type ToggleProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> & {
  label: string;
  description?: string;
};

/** Native checkbox with role="switch": keyboard, form and aria-checked support for free. */
export function Switch({ label, description, className, id, ...rest }: ToggleProps) {
  return (
    <label
      htmlFor={id}
      className={cn('flex min-h-11 cursor-pointer items-center justify-between gap-4', className)}
    >
      <span className="min-w-0">
        <span className="block font-semibold text-ink">{label}</span>
        {description && <span className="block text-[13px] text-muted">{description}</span>}
      </span>
      <input
        id={id}
        type="checkbox"
        role="switch"
        className={cn(
          'relative h-7 w-12 flex-none cursor-pointer appearance-none rounded-full bg-line-strong transition-colors duration-200',
          'before:absolute before:top-0.5 before:left-0.5 before:size-6 before:rounded-full before:bg-white before:shadow-sm',
          'before:transition-transform before:duration-200 before:ease-[var(--ease-spring)]',
          'checked:bg-brand checked:before:translate-x-5 disabled:cursor-not-allowed disabled:opacity-50',
        )}
        {...rest}
      />
    </label>
  );
}

export function Checkbox({ label, description, className, id, ...rest }: ToggleProps) {
  return (
    <label htmlFor={id} className={cn('flex min-h-11 cursor-pointer items-start gap-3 py-2', className)}>
      <input
        id={id}
        type="checkbox"
        className="mt-0.5 size-5 flex-none cursor-pointer accent-brand disabled:cursor-not-allowed"
        {...rest}
      />
      <span className="min-w-0">
        <span className="block font-semibold text-ink">{label}</span>
        {description && <span className="block text-[13px] text-muted">{description}</span>}
      </span>
    </label>
  );
}

/** iOS-style segmented control (period pickers, inbox filters, login tabs). */
export function SegmentedControl<T extends string>({
  label,
  options,
  value,
  onChange,
  block,
}: {
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  block?: boolean;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={cn('inline-flex gap-1 rounded-full bg-brand-soft p-1', block && 'flex w-full')}
    >
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(o.value)}
            className={cn(
              'min-h-10 flex-1 rounded-full px-4 text-sm font-bold whitespace-nowrap transition-[background-color,color,box-shadow] duration-200',
              on ? 'bg-surface text-brand shadow-sm' : 'text-muted hover:text-ink',
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
