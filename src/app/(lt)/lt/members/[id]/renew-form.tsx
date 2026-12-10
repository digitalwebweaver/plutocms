'use client';

import { useActionState, useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Field, Input, Textarea } from '@/components/ui/field';
import { BottomSheet } from '@/components/ui/overlay';
import { toast } from '@/components/ui/toast';
import { addDays } from '@/lib/format';
import { renewMembershipAction, type ActionState } from '@/server/actions/members';

/** Renew dialog (FR-MSHIP-007). Suggests one year after the current expiry (or today). */
export function RenewButton({
  memberId,
  expiresOn,
  today,
}: {
  memberId: number;
  expiresOn: string | null;
  today: string;
}) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState<ActionState, FormData>(
    renewMembershipAction.bind(null, memberId),
    {},
  );
  useEffect(() => {
    if (state.ok) {
      toast(state.message ?? 'Saved');
      setOpen(false);
    }
  }, [state]);
  const base = expiresOn && expiresOn > today ? expiresOn : today;
  const fe = state.fieldErrors ?? {};
  const label = expiresOn ? 'Renew' : 'Set expiry date';

  return (
    <>
      <Button size="sm" onClick={() => setOpen(true)}>
        {label}
      </Button>
      <BottomSheet
        open={open}
        onClose={() => setOpen(false)}
        title={expiresOn ? 'Renew membership' : 'Set expiry date'}
        description="The previous expiry date is kept in the renewal history."
      >
        <form action={action} className="flex flex-col gap-5" noValidate>
          {state.error && (
            <p
              role="alert"
              className="rounded-input bg-danger-soft px-4 py-3 text-sm font-semibold text-danger"
            >
              {state.error}
            </p>
          )}
          <Field id="renew-date" label="New expiry date" error={fe.expiresOn}>
            <Input
              id="renew-date"
              name="expiresOn"
              type="date"
              defaultValue={addDays(base, 365)}
              invalid={!!fe.expiresOn}
            />
          </Field>
          <Field id="renew-note" label="Note" optional hint="E.g. fee received, receipt number.">
            <Textarea id="renew-note" name="note" maxLength={500} className="min-h-20" />
          </Field>
          <Button type="submit" loading={pending}>
            {label}
          </Button>
        </form>
      </BottomSheet>
    </>
  );
}
