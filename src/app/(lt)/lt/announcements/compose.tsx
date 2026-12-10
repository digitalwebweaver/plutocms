'use client';

import { useActionState, useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/controls';
import { Field, Input, Textarea } from '@/components/ui/field';
import { toast } from '@/components/ui/toast';
import { sendAnnouncementAction } from '@/server/actions/notifications';

type State = { ok?: boolean; error?: string; message?: string; fieldErrors?: Record<string, string> };

/** FR-LT-005: in-app always; push and email optional. */
export function ComposeAnnouncement() {
  const [state, action, pending] = useActionState<State, FormData>(sendAnnouncementAction, {});
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.ok) {
      toast(state.message ?? 'Sent');
      form.current?.reset();
    }
  }, [state]);
  const fe = state.fieldErrors ?? {};
  return (
    <form ref={form} action={action} className="flex flex-col gap-4" noValidate>
      {state.error && (
        <p role="alert" className="rounded-input bg-danger-soft px-4 py-3 text-sm font-semibold text-danger">
          {state.error}
        </p>
      )}
      <Field id="an-title" label="Title" error={fe.title}>
        <Input id="an-title" name="title" maxLength={160} invalid={!!fe.title} />
      </Field>
      <Field id="an-body" label="Message" error={fe.body} hint="Plain text. Line breaks are kept.">
        <Textarea id="an-body" name="body" maxLength={2000} className="min-h-32" invalid={!!fe.body} />
      </Field>
      <div className="flex flex-col gap-1">
        <p className="text-[13.5px] font-bold text-ink">Also send as</p>
        <Checkbox
          id="an-push"
          name="push"
          defaultChecked
          label="Push notification"
          description="To members who turned notifications on."
        />
        <Checkbox
          id="an-email"
          name="email"
          label="Email"
          description="Members who turned announcement emails off won’t get it."
        />
      </div>
      <Button type="submit" loading={pending} className="self-start">
        Send to all active members
      </Button>
    </form>
  );
}
