'use client';

import Image from 'next/image';
import { useActionState, useState } from 'react';
import { AuthNotice } from '@/components/app/auth-frame';
import { OtpInput } from '@/components/app/otp-input';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/controls';
import { Field, Input } from '@/components/ui/field';
import { Icon } from '@/components/ui/icon';
import { toast } from '@/components/ui/toast';
import {
  confirmTwoFactorSetupAction,
  startTwoFactorSetupAction,
  type SetupState,
} from '@/server/actions/two-factor';

const Steps = ({ at }: { at: 1 | 2 }) => (
  <ol className="mb-6 flex gap-2" aria-label="Setup steps">
    {['Confirm password', 'Scan and save codes'].map((label, i) => (
      <li
        key={label}
        aria-current={i + 1 === at ? 'step' : undefined}
        className={`flex-1 rounded-full px-2 py-1.5 text-center text-xs font-bold ${
          i + 1 < at
            ? 'bg-success-soft text-success'
            : i + 1 === at
              ? 'bg-brand text-white'
              : 'bg-brand-soft text-muted'
        }`}
      >
        {i + 1}. {label}
      </li>
    ))}
  </ol>
);

/**
 * 2FA enrolment (FR-AUTH-007). Recovery codes are shown and confirmed *before* turning 2FA on, so
 * turning it on can go straight to the dashboard.
 */
export function SetupWizard({ next, alreadyOn, home }: { next?: string; alreadyOn: boolean; home: string }) {
  const [started, start, starting] = useActionState<SetupState, FormData>(startTwoFactorSetupAction, {
    step: 'password',
  });
  const [confirmed, confirm, confirming] = useActionState<SetupState, FormData>(confirmTwoFactorSetupAction, {
    step: 'verify',
  });
  const [saved, setSaved] = useState(false);

  if (alreadyOn && started.step === 'password') {
    return (
      <div className="flex flex-col items-start gap-4">
        <AuthNotice tone="success">Two-step verification is already on for your account.</AuthNotice>
        <a href={home} className="font-semibold text-brand-2 hover:text-brand">
          Continue
        </a>
      </div>
    );
  }

  if (started.step === 'verify') {
    const codes = started.backupCodes ?? [];
    const text = `LVB Pluto recovery codes (each works once)\n\n${codes.join('\n')}\n`;
    return (
      <div className="flex flex-col gap-5">
        <Steps at={2} />
        <section className="flex flex-col gap-3">
          <h2 className="font-bold text-ink">1. Scan with your authenticator app</h2>
          <p className="text-sm text-muted">
            Google Authenticator, Microsoft Authenticator, Authy or any TOTP app.
          </p>
          {started.qr && (
            <Image
              src={started.qr}
              alt="QR code for your authenticator app"
              width={200}
              height={200}
              unoptimized
              className="mx-auto rounded-card border border-line"
            />
          )}
          <details className="text-sm text-muted">
            <summary className="cursor-pointer font-semibold text-brand-2">
              Can’t scan? Enter this key
            </summary>
            <p className="mt-2 font-mono break-all text-ink">{started.manualKey}</p>
          </details>
        </section>

        <section className="flex flex-col gap-3">
          <h2 className="font-bold text-ink">2. Save your recovery codes</h2>
          <p className="text-sm text-muted">Use one if you lose your phone. Each code works once.</p>
          <ul
            aria-label="Recovery codes"
            className="grid grid-cols-2 gap-2 rounded-card border border-line bg-tint p-4 font-mono text-sm text-ink"
          >
            {codes.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
          <div className="flex gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => navigator.clipboard.writeText(text).then(() => toast('Recovery codes copied'))}
            >
              <Icon name="link" /> Copy
            </Button>
            <a
              className="inline-flex h-11 items-center gap-2 rounded-full border border-line-strong px-5 text-sm font-bold text-brand"
              href={`data:text/plain;charset=utf-8,${encodeURIComponent(text)}`}
              download="lvb-pluto-recovery-codes.txt"
            >
              <Icon name="arrow" className="rotate-90" /> Download
            </a>
          </div>
          <Checkbox
            id="saved"
            label="I’ve saved my recovery codes"
            checked={saved}
            onChange={(e) => setSaved(e.target.checked)}
          />
        </section>

        <form action={confirm} className="flex flex-col gap-5" noValidate>
          {next && <input type="hidden" name="next" value={next} />}
          <h2 className="font-bold text-ink">3. Enter the code from the app</h2>
          {confirmed.error && <AuthNotice tone="error">{confirmed.error}</AuthNotice>}
          <Field id="code" label="Code from the app">
            <OtpInput id="code" name="code" invalid={!!confirmed.error} />
          </Field>
          <Button type="submit" block loading={confirming} disabled={!saved}>
            Verify and turn on
          </Button>
        </form>
      </div>
    );
  }

  return (
    <form action={start} className="flex flex-col gap-5" noValidate>
      <Steps at={1} />
      {started.error && <AuthNotice tone="error">{started.error}</AuthNotice>}
      <Field id="password" label="Confirm your password">
        <Input
          id="password"
          name="password"
          type="password"
          icon="lock"
          autoComplete="current-password"
          required
        />
      </Field>
      <Button type="submit" block loading={starting}>
        Continue <Icon name="arrow" />
      </Button>
    </form>
  );
}
