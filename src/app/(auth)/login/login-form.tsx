'use client';

import Link from 'next/link';
import { useActionState, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/field';
import { Icon } from '@/components/ui/icon';
import { loginAction, type LoginState } from '@/server/actions/auth';

export function LoginForm({ next }: { next?: string }) {
  const [state, action, pending] = useActionState<LoginState, FormData>(loginAction, {});
  const [show, setShow] = useState(false);
  const fe = state.fieldErrors;

  return (
    <form action={action} noValidate className="flex flex-col gap-5">
      {next && <input type="hidden" name="next" value={next} />}

      {state.error && (
        <p
          role="alert"
          className="flex items-start gap-2.5 rounded-input bg-danger-soft px-4 py-3 text-sm font-semibold text-danger"
        >
          <Icon name="alert" className="mt-0.5 flex-none text-base" />
          {state.error}
        </p>
      )}

      <Field id="identifier" label="Email or mobile number" error={fe?.identifier}>
        <Input
          id="identifier"
          name="identifier"
          icon="user"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          inputMode="email"
          defaultValue={state.identifier}
          invalid={!!fe?.identifier}
          required
        />
      </Field>

      <Field id="password" label="Password" error={fe?.password}>
        <div className="relative">
          <Input
            id="password"
            name="password"
            type={show ? 'text' : 'password'}
            icon="lock"
            autoComplete="current-password"
            invalid={!!fe?.password}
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

      <Link
        href="/forgot-password"
        className="-mt-2 self-end text-sm font-semibold text-brand-2 hover:text-brand"
      >
        Forgot password?
      </Link>

      <Button type="submit" block loading={pending}>
        {pending ? 'Logging in…' : 'Log in'}
        {!pending && <Icon name="arrow" />}
      </Button>
    </form>
  );
}
