'use client';

import { useActionState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Field, Select, Textarea } from '@/components/ui/field';
import { toast } from '@/components/ui/toast';
import { updateVisitorAction } from '@/server/actions/visitors';
import type { ActionState } from '@/server/actions/members';

const STATUSES = [
  ['new', 'New'],
  ['contacted', 'Contacted'],
  ['visited', 'Visited'],
  ['joined', 'Joined'],
  ['closed', 'Closed'],
] as const;

/** FR-LT-004: assignee, status and notes in one save. */
export function VisitorForm({
  id,
  status,
  assignedTo,
  notes,
  people,
}: {
  id: number;
  status: string;
  assignedTo: string | null;
  notes: string | null;
  people: { id: string; label: string }[];
}) {
  const [state, action, pending] = useActionState<ActionState, FormData>(
    updateVisitorAction.bind(null, id),
    {},
  );
  useEffect(() => {
    if (state.ok) toast(state.message ?? 'Saved');
  }, [state]);
  const fe = state.fieldErrors ?? {};
  // Someone no longer on the LT stays selectable until reassigned.
  const options =
    assignedTo && !people.some((p) => p.id === assignedTo)
      ? [{ id: assignedTo, label: 'Former LT member' }, ...people]
      : people;
  return (
    <form action={action} className="flex flex-col gap-4" aria-label="Follow-up">
      {state.error && (
        <p role="alert" className="rounded-input bg-danger-soft px-4 py-3 text-sm font-semibold text-danger">
          {state.error}
        </p>
      )}
      <Field id="v-assigned" label="Assigned to" error={fe.assignedTo}>
        <Select id="v-assigned" name="assignedTo" defaultValue={assignedTo ?? ''} invalid={!!fe.assignedTo}>
          <option value="">Not assigned</option>
          {options.map((p) => (
            <option key={p.id} value={p.id}>
              {p.label}
            </option>
          ))}
        </Select>
      </Field>
      <Field id="v-status" label="Status" error={fe.status}>
        <Select id="v-status" name="status" defaultValue={status} invalid={!!fe.status}>
          {STATUSES.map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </Select>
      </Field>
      <Field id="v-notes" label="Notes" optional error={fe.notes} hint="Only the Leadership Team sees these.">
        <Textarea
          id="v-notes"
          name="notes"
          defaultValue={notes ?? ''}
          maxLength={4000}
          className="min-h-32"
          invalid={!!fe.notes}
        />
      </Field>
      <Button type="submit" loading={pending} className="self-start">
        Save
      </Button>
    </form>
  );
}
