'use client';

import Link from 'next/link';
import { useActionState } from 'react';
import { AuthNotice } from '@/components/app/auth-frame';
import { PasswordFields } from '@/components/app/password-fields';
import { Button } from '@/components/ui/button';
import { resetPasswordAction, type PasswordFormState } from '@/server/actions/auth';

export function ResetForm({ token, minLength }: { token: string; minLength: number }) {
  const [state, action, pending] = useActionState<PasswordFormState, FormData>(resetPasswordAction, {});
  return (
    <form action={action} className="flex flex-col gap-5" noValidate>
      <input type="hidden" name="token" value={token} />
      {state.error && (
        <AuthNotice tone="error">
          {state.error}{' '}
          <Link href="/forgot-password" className="underline">
            Request a new link
          </Link>
        </AuthNotice>
      )}
      <PasswordFields minLength={minLength} errors={state.fieldErrors} />
      <Button type="submit" block loading={pending}>
        Save new password
      </Button>
    </form>
  );
}
