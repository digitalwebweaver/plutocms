'use client';

import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/controls';
import { Dialog } from '@/components/ui/overlay';
import { toast } from '@/components/ui/toast';
import { setTwoFactorRequiredAction } from '@/server/actions/settings';

/** Super Admin switch: require 2FA for LT and Super Admin (owner request: must be possible to turn off). */
export function TwoFactorSetting({ required }: { required: boolean }) {
  const [on, setOn] = useState(required);
  const [confirmOff, setConfirmOff] = useState(false);
  const [pending, start] = useTransition();

  const save = (value: boolean) =>
    start(async () => {
      const res = await setTwoFactorRequiredAction(value);
      if (!res.ok) return toast(res.error ?? 'Could not save', 'error');
      setOn(value);
      setConfirmOff(false);
      toast(
        value
          ? 'Two-step verification is now required for LT and Super Admin'
          : 'Two-step verification is now optional',
      );
    });

  return (
    <>
      <Switch
        id="require-2fa"
        label="Require two-step verification for LT and Super Admin"
        description={
          on
            ? 'On: these accounts must use an authenticator app at login.'
            : 'Off: two-step verification is optional for everyone.'
        }
        checked={on}
        disabled={pending}
        onChange={(e) => (e.target.checked ? save(true) : setConfirmOff(true))}
      />
      <Dialog
        open={confirmOff}
        onClose={() => setConfirmOff(false)}
        title="Make two-step verification optional?"
        description="LT and Super Admin accounts will be able to log in with only a password. People who already set it up keep using it."
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmOff(false)}>
              Keep it required
            </Button>
            <Button variant="destructive" loading={pending} onClick={() => save(false)}>
              Make optional
            </Button>
          </>
        }
      >
        <span />
      </Dialog>
    </>
  );
}
