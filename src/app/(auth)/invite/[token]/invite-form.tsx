'use client';

import type { Route } from 'next';
import Link from 'next/link';
import { useActionState } from 'react';
import { AuthNotice } from '@/components/app/auth-frame';
import { PasswordFields } from '@/components/app/password-fields';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { acceptInviteAction, type PasswordFormState } from '@/server/actions/auth';

export function InviteForm({ token, email, minLength }: { token: string; email: string; minLength: number }) {
  const [state, action, pending] = useActionState<PasswordFormState, FormData>(acceptInviteAction, {});
  return (
    <form action={action} className="flex flex-col gap-5" noValidate>
      <input type="hidden" name="token" value={token} />
      <input type="hidden" name="email" value={email} />
      {/* Lets password managers save the login against the right account */}
      <input type="email" name="username" value={email} autoComplete="username" readOnly hidden />
      {state.error && <AuthNotice tone="error">{state.error}</AuthNotice>}
      <PasswordFields minLength={minLength} errors={state.fieldErrors} />
      {/* DPDP consent at onboarding (NFR-COMP-001). */}
      <div className="flex flex-col gap-1.5">
        <label
          htmlFor="consent"
          className="flex cursor-pointer items-start gap-3 text-[14px] leading-relaxed text-ink"
        >
          <input
            id="consent"
            name="consent"
            type="checkbox"
            required
            aria-invalid={state.fieldErrors?.consent ? true : undefined}
            aria-describedby={state.fieldErrors?.consent ? 'consent-error' : undefined}
            className="mt-0.5 size-5 flex-none cursor-pointer accent-brand"
          />
          <span>
            I agree to the{' '}
            <Link href={'/privacy' as Route} target="_blank" className="font-semibold text-brand-2 underline">
              privacy notice
            </Link>
            . My member page is public; my login email and membership dates stay private.
          </span>
        </label>
        {state.fieldErrors?.consent && (
          <p id="consent-error" className="text-[13px] font-semibold text-danger">
            {state.fieldErrors.consent}
          </p>
        )}
      </div>
      <Button type="submit" block loading={pending}>
        {pending ? 'Setting up…' : 'Set password and continue'}
        {!pending && <Icon name="arrow" />}
      </Button>
    </form>
  );
}
