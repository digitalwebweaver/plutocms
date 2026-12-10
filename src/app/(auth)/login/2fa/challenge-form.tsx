'use client';

import { useActionState, useState, useTransition } from 'react';
import { AuthNotice } from '@/components/app/auth-frame';
import { OtpInput } from '@/components/app/otp-input';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/field';
import {
  sendSecondFactorEmailAction,
  verifySecondFactorAction,
  type ChallengeState,
} from '@/server/actions/two-factor';

type Method = 'totp' | 'backup' | 'email';

export function ChallengeForm({ next }: { next?: string }) {
  const [method, setMethod] = useState<Method>('totp');
  const [state, verify, verifying] = useActionState<ChallengeState, FormData>(verifySecondFactorAction, {});
  const [emailState, setEmailState] = useState<ChallengeState>({});
  const [sending, startSending] = useTransition();

  const sendEmail = () =>
    startSending(async () => {
      setEmailState(await sendSecondFactorEmailAction());
      setMethod('email');
    });

  return (
    <div className="flex flex-col gap-5">
      <form action={verify} className="flex flex-col gap-5" noValidate key={method}>
        <input type="hidden" name="method" value={method} />
        {next && <input type="hidden" name="next" value={next} />}
        {(state.error || emailState.error) && (
          <AuthNotice tone="error">{state.error ?? emailState.error}</AuthNotice>
        )}
        {method === 'email' && emailState.emailSent && (
          <AuthNotice tone="success">We’ve emailed you a 6-digit code. It expires in 10 minutes.</AuthNotice>
        )}
        {method === 'backup' ? (
          <Field
            id="code"
            label="Recovery code"
            hint="One of the 10 codes you saved when you set up 2FA. Each works once."
          >
            <Input
              id="code"
              name="code"
              autoComplete="off"
              spellCheck={false}
              className="font-mono"
              required
            />
          </Field>
        ) : (
          <Field id="code" label={method === 'email' ? 'Code from your email' : 'Authenticator code'}>
            <OtpInput id="code" name="code" invalid={!!state.error} />
          </Field>
        )}
        <Button type="submit" block loading={verifying}>
          {verifying ? 'Checking…' : 'Verify and continue'}
        </Button>
      </form>

      <div className="flex flex-col items-center gap-1 text-sm">
        {method !== 'totp' && (
          <Button variant="ghost" size="sm" onClick={() => setMethod('totp')}>
            Use my authenticator app
          </Button>
        )}
        {method !== 'backup' && (
          <Button variant="ghost" size="sm" onClick={() => setMethod('backup')}>
            Use a recovery code
          </Button>
        )}
        {method !== 'email' && (
          <Button variant="ghost" size="sm" onClick={sendEmail} loading={sending}>
            Email me a code instead
          </Button>
        )}
      </div>
    </div>
  );
}
