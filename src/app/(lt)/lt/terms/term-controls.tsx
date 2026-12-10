'use client';

import { useActionState, useEffect, useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { Field, Input, Select } from '@/components/ui/field';
import { Icon } from '@/components/ui/icon';
import { BottomSheet, Dialog } from '@/components/ui/overlay';
import { toast } from '@/components/ui/toast';
import { createTermAction, endTermAction, type TermFormState } from '@/server/actions/lt-terms';

const ROLES = [
  { value: 'president', label: 'President' },
  { value: 'vice_president', label: 'Vice President' },
  { value: 'secretary', label: 'Secretary' },
  { value: 'treasurer', label: 'Treasurer' },
];

export function AddTermButton({
  people,
  defaults,
}: {
  people: { userId: string; name: string; businessName: string }[];
  defaults: { startsOn: string; endsOn: string };
}) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState<TermFormState, FormData>(createTermAction, {});
  const fe = state.fieldErrors;

  useEffect(() => {
    if (state.status === 201) {
      setOpen(false);
      toast('LT term added');
    }
  }, [state]);

  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <Icon name="plus" /> Add term
      </Button>
      <BottomSheet
        open={open}
        onClose={() => setOpen(false)}
        title="Add an LT term"
        description="The member gets LT access from the start date and loses it after the end date."
        footer={
          <Button type="submit" form="term-form" block loading={pending}>
            Add term
          </Button>
        }
      >
        <form id="term-form" action={action} className="flex flex-col gap-5" noValidate>
          {state.error && (
            <p
              role="alert"
              className="rounded-input bg-danger-soft px-4 py-3 text-sm font-semibold text-danger"
            >
              {state.error}
            </p>
          )}
          <Field id="term-user" label="Member" error={fe?.userId}>
            <Select id="term-user" name="userId" defaultValue="" invalid={!!fe?.userId}>
              <option value="" disabled>
                Choose a member
              </option>
              {people.map((p) => (
                <option key={p.userId} value={p.userId}>
                  {p.name} · {p.businessName}
                </option>
              ))}
            </Select>
          </Field>
          <Field id="term-role" label="Role" error={fe?.role}>
            <Select id="term-role" name="role" defaultValue="" invalid={!!fe?.role}>
              <option value="" disabled>
                Choose a role
              </option>
              {ROLES.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </Select>
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field id="term-start" label="Starts" error={fe?.startsOn}>
              <Input
                id="term-start"
                name="startsOn"
                type="date"
                defaultValue={defaults.startsOn}
                invalid={!!fe?.startsOn}
              />
            </Field>
            <Field id="term-end" label="Ends" error={fe?.endsOn}>
              <Input
                id="term-end"
                name="endsOn"
                type="date"
                defaultValue={defaults.endsOn}
                invalid={!!fe?.endsOn}
              />
            </Field>
          </div>
          <p className="text-[13px] text-muted">
            One person can hold two roles (for example Secretary and Treasurer): add a term for each.
          </p>
        </form>
      </BottomSheet>
    </>
  );
}

export function EndTermButton({
  termId,
  name,
  role,
  upcoming,
}: {
  termId: number;
  name: string;
  role: string;
  upcoming?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const verb = upcoming ? 'Cancel' : 'End';

  const confirm = () =>
    start(async () => {
      const res = await endTermAction(termId);
      setOpen(false);
      toast(
        res.status === 201
          ? `${role} term ${upcoming ? 'cancelled' : 'ended'}`
          : (res.error ?? 'Could not end term'),
        res.status === 201 ? 'success' : 'error',
      );
    });

  return (
    <>
      <Button
        variant="ghost"
        size="sm"
        onClick={() => setOpen(true)}
        aria-label={`${verb} ${name}’s ${role} term`}
      >
        {verb}
      </Button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title={`${verb} ${name}’s term as ${role}?`}
        description={
          upcoming
            ? 'The term will be removed.'
            : 'Their LT access stops immediately. They stay a member and keep their page.'
        }
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)}>
              Keep
            </Button>
            <Button variant="destructive" loading={pending} onClick={confirm}>
              {verb} term
            </Button>
          </>
        }
      >
        <span />
      </Dialog>
    </>
  );
}
