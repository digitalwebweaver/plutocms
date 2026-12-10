'use client';

import { useActionState, useEffect, useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { SegmentedControl } from '@/components/ui/controls';
import { Field, Input, Select } from '@/components/ui/field';
import { Icon } from '@/components/ui/icon';
import { BottomSheet, Dialog } from '@/components/ui/overlay';
import { toast } from '@/components/ui/toast';
import type { ActionState } from '@/server/actions/members';
import { addAssignmentAction, endAssignmentAction } from '@/server/actions/teams';

type Term = { startsOn: string; endsOn: string };

export function AddAssignmentButton({
  teamId,
  people,
  titles,
  terms,
}: {
  teamId: number;
  people: { memberId: number; name: string; businessName: string }[];
  titles: { lead: string; member: string };
  terms: { current: Term; next: Term };
}) {
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState<'lead' | 'member'>('member');
  const [title, setTitle] = useState(titles.member);
  const [state, action, pending] = useActionState<ActionState, FormData>(
    addAssignmentAction.bind(null, teamId),
    {},
  );
  useEffect(() => {
    if (state.ok) {
      toast(state.message ?? 'Saved');
      setOpen(false);
    }
  }, [state]);
  const fe = state.fieldErrors ?? {};

  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <Icon name="plus" /> Add person
      </Button>
      <BottomSheet
        open={open}
        onClose={() => setOpen(false)}
        title="Add to the team"
        description="One member can serve on several teams at once."
        footer={
          <Button type="submit" form="assign-form" block loading={pending}>
            Add to the team
          </Button>
        }
      >
        <form id="assign-form" action={action} className="grid grid-cols-1 gap-5 sm:grid-cols-2" noValidate>
          {state.error && (
            <p
              role="alert"
              className="rounded-input bg-danger-soft px-4 py-3 text-sm font-semibold text-danger sm:col-span-2"
            >
              {state.error}
            </p>
          )}
          <div className="sm:col-span-2">
            <Field id="as-member" label="Member" error={fe.memberId}>
              <Select id="as-member" name="memberId" defaultValue="" invalid={!!fe.memberId}>
                <option value="" disabled>
                  Choose a member
                </option>
                {people.map((p) => (
                  <option key={p.memberId} value={p.memberId}>
                    {p.name} · {p.businessName}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <div className="flex flex-col gap-1.5 sm:col-span-2">
            <span className="text-[13.5px] font-bold text-ink" aria-hidden="true">
              Position
            </span>
            <SegmentedControl
              label="Position"
              value={position}
              onChange={(v) => {
                setPosition(v);
                setTitle(v === 'lead' ? titles.lead : titles.member);
              }}
              options={[
                { value: 'member', label: 'Member' },
                { value: 'lead', label: 'Lead' },
              ]}
            />
            <input type="hidden" name="position" value={position} />
          </div>
          <div className="sm:col-span-2">
            <Field
              id="as-title"
              label="Badge title"
              hint="Shown on their page, e.g. “Chapter Growth Coordinator”."
              error={fe.displayTitle}
            >
              <Input
                id="as-title"
                name="displayTitle"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={120}
              />
            </Field>
          </div>
          <Field id="as-start" label="Starts" error={fe.startsOn}>
            <Input
              id="as-start"
              name="startsOn"
              type="date"
              defaultValue={terms.current.startsOn}
              invalid={!!fe.startsOn}
            />
          </Field>
          <Field id="as-end" label="Ends" error={fe.endsOn}>
            <Input
              id="as-end"
              name="endsOn"
              type="date"
              defaultValue={terms.current.endsOn}
              invalid={!!fe.endsOn}
            />
          </Field>
        </form>
      </BottomSheet>
    </>
  );
}

export function EndAssignmentButton({
  assignmentId,
  teamId,
  name,
  upcoming,
}: {
  assignmentId: number;
  teamId: number;
  name: string;
  upcoming: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  return (
    <>
      <Button size="sm" variant="ghost" onClick={() => setOpen(true)} aria-label={`Remove ${name}`}>
        Remove
      </Button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title={`Remove ${name}?`}
        description={
          upcoming
            ? 'This upcoming role is deleted.'
            : 'Their role ends today and moves to past terms (it stays in their chapter service history).'
        }
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              loading={pending}
              onClick={() =>
                start(async () => {
                  const s = await endAssignmentAction(assignmentId, teamId);
                  toast(s.message || s.error || 'Done', s.ok ? 'success' : 'error');
                  setOpen(false);
                })
              }
            >
              Remove
            </Button>
          </>
        }
      >
        {null}
      </Dialog>
    </>
  );
}
