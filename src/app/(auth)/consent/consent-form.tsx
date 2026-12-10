'use client';

import { useActionState } from 'react';
import { AuthNotice } from '@/components/app/auth-frame';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/controls';
import { Icon } from '@/components/ui/icon';
import { giveConsentAction } from '@/server/actions/auth';

export function ConsentForm() {
  const [state, action, pending] = useActionState(giveConsentAction, {});
  return (
    <form action={action} className="flex flex-col gap-5" noValidate>
      {state.error && <AuthNotice tone="error">{state.error}</AuthNotice>}
      <Checkbox id="consent" name="consent" label="I have read the privacy notice and agree to it" required />
      <Button type="submit" block loading={pending}>
        {pending ? 'Saving…' : 'Agree and continue'}
        {!pending && <Icon name="arrow" />}
      </Button>
    </form>
  );
}
