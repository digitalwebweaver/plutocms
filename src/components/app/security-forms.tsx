'use client';

import { useActionState, useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/field';
import { Dialog } from '@/components/ui/overlay';
import { toast } from '@/components/ui/toast';
import {
  changeEmailAction,
  changePasswordAction,
  disableTwoFactorAction,
  revokeOtherSessionsAction,
  revokeSessionAction,
  type FormState,
} from '@/server/actions/security';

function Notice({ state }: { state: FormState }) {
  if (state.error) {
    return (
      <p role="alert" className="rounded-input bg-danger-soft px-4 py-3 text-sm font-semibold text-danger">
        {state.error}
      </p>
    );
  }
  if (state.ok && state.message) {
    return (
      <p role="status" className="rounded-input bg-success-soft px-4 py-3 text-sm font-semibold text-success">
        {state.message}
      </p>
    );
  }
  return null;
}

export function ChangePasswordForm({ minLength, path }: { minLength: number; path: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(changePasswordAction, {});
  const fe = state.fieldErrors ?? {};
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <input type="hidden" name="path" value={path} />
      <Notice state={state} />
      <Field id="current" label="Current password" error={fe.current}>
        <Input
          id="current"
          name="current"
          type="password"
          autoComplete="current-password"
          invalid={!!fe.current}
        />
      </Field>
      <Field
        id="new-password"
        label="New password"
        error={fe.password}
        hint={`At least ${minLength} characters.`}
      >
        <Input
          id="new-password"
          name="password"
          type="password"
          autoComplete="new-password"
          invalid={!!fe.password}
        />
      </Field>
      <Field id="confirm" label="Confirm new password" error={fe.confirm}>
        <Input
          id="confirm"
          name="confirm"
          type="password"
          autoComplete="new-password"
          invalid={!!fe.confirm}
        />
      </Field>
      <div>
        <Button type="submit" loading={pending}>
          Change password
        </Button>
      </div>
    </form>
  );
}

export function DisableTwoFactor() {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState<FormState, FormData>(async (prev, fd) => {
    const res = await disableTwoFactorAction(prev, fd);
    if (res.ok) {
      setOpen(false);
      toast(res.message ?? 'Two-step verification is off');
    }
    return res;
  }, {});
  return (
    <>
      <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>
        Turn off
      </Button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title="Turn off two-step verification?"
        description="Your account will be protected by your password only."
      >
        <form action={action} className="flex flex-col gap-4" noValidate>
          {state.error && <Notice state={state} />}
          <Field id="tf-password" label="Confirm your password" error={state.fieldErrors?.password}>
            <Input id="tf-password" name="password" type="password" autoComplete="current-password" />
          </Field>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setOpen(false)}>
              Keep it on
            </Button>
            <Button type="submit" variant="destructive" loading={pending}>
              Turn off
            </Button>
          </div>
        </form>
      </Dialog>
    </>
  );
}

export function RevokeSessionButton({ sessionId, device }: { sessionId: string; device: string }) {
  const [pending, start] = useTransition();
  return (
    <Button
      variant="ghost"
      size="sm"
      loading={pending}
      aria-label={`Log out ${device}`}
      onClick={() =>
        start(async () => {
          const res = await revokeSessionAction(sessionId);
          toast(res.message ?? res.error ?? 'Done', res.ok ? 'success' : 'error');
        })
      }
    >
      Log out
    </Button>
  );
}

export function RevokeOthersButton() {
  const [pending, start] = useTransition();
  return (
    <Button
      variant="secondary"
      size="sm"
      loading={pending}
      onClick={() =>
        start(async () => {
          const res = await revokeOtherSessionsAction();
          toast(res.message ?? 'Done', res.ok ? 'success' : 'error');
        })
      }
    >
      Log out all other devices
    </Button>
  );
}

export function ChangeEmailForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(changeEmailAction, {});
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <Notice state={state} />
      <Field id="new-email" label="New email address" error={state.fieldErrors?.email}>
        <Input
          id="new-email"
          name="email"
          type="email"
          autoComplete="email"
          invalid={!!state.fieldErrors?.email}
        />
      </Field>
      <div>
        <Button type="submit" variant="secondary" loading={pending}>
          Send confirmation link
        </Button>
      </div>
    </form>
  );
}
