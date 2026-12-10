'use client';

import { useState } from 'react';
import { cn } from '@/lib/cn';

/**
 * 6-digit code entry (plan/11 §4 Auth). One real input (so paste, autofill from SMS/email
 * `one-time-code`, and screen readers all work) drawn as six boxes.
 */
export function OtpInput({ id, name, invalid }: { id: string; name: string; invalid?: boolean }) {
  const [value, setValue] = useState('');
  const [focused, setFocused] = useState(false);
  return (
    <div className="relative">
      <input
        id={id}
        name={name}
        value={value}
        onChange={(e) => setValue(e.target.value.replace(/\D/g, '').slice(0, 6))}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="\d{6}"
        maxLength={6}
        aria-invalid={invalid || undefined}
        autoFocus
        className="absolute inset-0 z-10 h-full w-full cursor-text bg-transparent text-transparent caret-transparent outline-none selection:bg-transparent"
      />
      <div aria-hidden="true" className="grid grid-cols-6 gap-2">
        {Array.from({ length: 6 }, (_, i) => {
          const active = focused && (i === value.length || (i === 5 && value.length === 6));
          return (
            <span
              key={i}
              className={cn(
                'flex h-14 items-center justify-center rounded-input border bg-tint text-2xl font-extrabold text-ink tabular-nums transition-[border-color,box-shadow] duration-150',
                invalid
                  ? 'border-danger'
                  : active
                    ? 'border-brand-2 bg-surface shadow-focus'
                    : 'border-line-strong',
              )}
            >
              {value[i] ?? ''}
            </span>
          );
        })}
      </div>
    </div>
  );
}
