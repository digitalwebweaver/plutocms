'use client';

import { useActionState } from 'react';
import { AuthNotice } from '@/components/app/auth-frame';
import { Honeypot } from '@/components/app/honeypot';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/field';
import { forgotPasswordAction, type PasswordFormState } from '@/server/actions/auth';

export function ForgotForm() {
  const [state, action, pending] = useActionState<PasswordFormState, FormData>(forgotPasswordAction, {});
  if (state.done) {
    return (
      <AuthNotice tone="success">
        If {state.email} has an account, a reset link is on its way. It works once and expires in 30 minutes.
      </AuthNotice>
    );
  }
  return (
    <form action={action} className="relative flex flex-col gap-5" noValidate>
      <Honeypot />
      <Field id="email" label="Email" error={state.error}>
        <Input
          id="email"
          name="email"
          type="email"
          icon="mail"
          autoComplete="email"
          inputMode="email"
          invalid={!!state.error}
          required
        />
      </Field>
      <Button type="submit" block loading={pending}>
        Send reset link
      </Button>
    </form>
  );
}
