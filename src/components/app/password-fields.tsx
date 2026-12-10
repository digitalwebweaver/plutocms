'use client';

import { useState } from 'react';
import { Field, Input } from '@/components/ui/field';
import { Icon } from '@/components/ui/icon';
import { cn } from '@/lib/cn';

/** New password + confirm with live checklist (FR-AUTH-005). The server re-checks everything. */
export function PasswordFields({
  minLength = 10,
  errors,
}: {
  minLength?: number;
  errors?: { password?: string; confirm?: string };
}) {
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [show, setShow] = useState(false);
  const rules = [
    { ok: password.length >= minLength, label: `At least ${minLength} characters` },
    { ok: password.length > 0 && password === confirm, label: 'Both passwords match' },
  ];

  return (
    <div className="flex flex-col gap-5">
      <Field id="password" label="New password" error={errors?.password}>
        <div className="relative">
          <Input
            id="password"
            name="password"
            type={show ? 'text' : 'password'}
            icon="lock"
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            invalid={!!errors?.password}
            className="pr-12"
            required
          />
          <button
            type="button"
            onClick={() => setShow((s) => !s)}
            aria-label={show ? 'Hide password' : 'Show password'}
            aria-pressed={show}
            className="absolute top-1/2 right-1 inline-flex size-11 -translate-y-1/2 items-center justify-center rounded-full text-lg text-muted hover:text-ink"
          >
            <Icon name={show ? 'eyeOff' : 'eye'} />
          </button>
        </div>
      </Field>
      <Field id="confirm" label="Confirm password" error={errors?.confirm}>
        <Input
          id="confirm"
          name="confirm"
          type={show ? 'text' : 'password'}
          icon="lock"
          autoComplete="new-password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          invalid={!!errors?.confirm}
          required
        />
      </Field>
      <ul className="flex flex-col gap-1.5 text-[13px]" aria-label="Password requirements">
        {rules.map((r) => (
          <li key={r.label} className={cn('flex items-center gap-2', r.ok ? 'text-success' : 'text-muted')}>
            <Icon name={r.ok ? 'check' : 'plus'} className={cn('text-base', !r.ok && 'rotate-45')} />
            {r.label}
            <span className="sr-only">{r.ok ? '(done)' : '(not yet)'}</span>
          </li>
        ))}
        <li className="flex items-center gap-2 text-muted">
          <Icon name="info" className="text-base" />
          Avoid common passwords. A phrase of 3–4 words works well.
        </li>
      </ul>
    </div>
  );
}
