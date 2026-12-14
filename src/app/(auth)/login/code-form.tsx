'use client';

import { useActionState } from 'react';
import { AuthNotice } from '@/components/app/auth-frame';
import { Honeypot } from '@/components/app/honeypot';
import { OtpInput } from '@/components/app/otp-input';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/field';
import { Icon } from '@/components/ui/icon';
import { requestLoginCodeAction, verifyLoginCodeAction, type CodeState } from '@/server/actions/auth';

/** Login with an emailed 6-digit code (FR-AUTH-002, D100): ask for a code, then enter it. */
export function CodeForm({ next }: { next?: string }) {
  const [sent, request, requesting] = useActionState<CodeState, FormData>(requestLoginCodeAction, {});
  const [checked, verify, verifying] = useActionState<CodeState, FormData>(verifyLoginCodeAction, {});
  const step = sent.sent && sent.identifier ? 'code' : 'ask';

  if (step === 'ask')
    return (
      <form action={request} noValidate className="flex flex-col gap-5">
        <Honeypot />
        {sent.error && <AuthNotice tone="error">{sent.error}</AuthNotice>}
        <Field
          id="code-identifier"
          label="Email or mobile number"
          hint="We’ll email a 6-digit code to the address on your account."
        >
          <Input
            id="code-identifier"
            name="identifier"
            icon="user"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            inputMode="email"
            defaultValue={sent.identifier}
            invalid={!!sent.error}
            required
          />
        </Field>
        <Button type="submit" block loading={requesting}>
          {requesting ? 'Sending…' : 'Email me a code'}
          {!requesting && <Icon name="arrow" />}
        </Button>
        <p className="text-center text-xs text-muted">
          Leadership Team accounts with two-step verification log in with their password.
        </p>
      </form>
    );

  return (
    <div className="flex flex-col gap-5">
      <form action={verify} noValidate className="flex flex-col gap-5">
        <input type="hidden" name="identifier" value={sent.identifier} />
        {next && <input type="hidden" name="next" value={next} />}
        {checked.error ? (
          <AuthNotice tone="error">{checked.error}</AuthNotice>
        ) : (
          <AuthNotice tone="success">
            If <strong>{sent.identifier}</strong> belongs to an account, we’ve emailed it a 6-digit code. It
            expires in 10 minutes. Check spam if it isn’t there in a minute.
          </AuthNotice>
        )}
        <Field id="login-code" label="Code from your email">
          <OtpInput id="login-code" name="code" invalid={!!checked.error} />
        </Field>
        <Button type="submit" block loading={verifying}>
          {verifying ? 'Checking…' : 'Log in'}
          {!verifying && <Icon name="arrow" />}
        </Button>
      </form>
      <form action={request} className="flex justify-center">
        <input type="hidden" name="identifier" value={sent.identifier} />
        <Button type="submit" variant="ghost" size="sm" loading={requesting}>
          Send a new code
        </Button>
      </form>
    </div>
  );
}
