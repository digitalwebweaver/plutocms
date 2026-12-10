'use client';

import { useActionState, useEffect, useRef, useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/field';
import { Icon } from '@/components/ui/icon';
import { BottomSheet, Dialog } from '@/components/ui/overlay';
import { toast } from '@/components/ui/toast';
import type { ActionState } from '@/server/actions/members';
import {
  archiveTeamAction,
  createTeamAction,
  moveTeamAction,
  renameTeamAction,
  rollOverAction,
} from '@/server/actions/teams';
import { termRange } from '@/lib/format';

const notify = (s: ActionState) => toast(s.message || s.error || 'Done', s.ok ? 'success' : 'error');

/** Reorder, rename, archive. The Leadership Team can only move. */
export function TeamControls({
  teamId,
  name,
  archived,
  locked,
  first,
  last,
}: {
  teamId: number;
  name: string;
  archived: boolean;
  locked: boolean;
  first: boolean;
  last: boolean;
}) {
  const [pending, start] = useTransition();
  const [renaming, setRenaming] = useState(false);
  const [state, rename, saving] = useActionState<ActionState, FormData>(
    renameTeamAction.bind(null, teamId),
    {},
  );
  useEffect(() => {
    if (state.ok) {
      toast(state.message ?? 'Saved');
      setRenaming(false);
    }
  }, [state]);
  const act = (fn: () => Promise<ActionState>) => start(async () => notify(await fn()));

  return (
    <>
      <Button
        size="sm"
        variant="ghost"
        aria-label={`Move ${name} up`}
        disabled={first || pending}
        onClick={() => act(() => moveTeamAction(teamId, 'up'))}
      >
        <Icon name="arrow" className="-rotate-90" />
      </Button>
      <Button
        size="sm"
        variant="ghost"
        aria-label={`Move ${name} down`}
        disabled={last || pending}
        onClick={() => act(() => moveTeamAction(teamId, 'down'))}
      >
        <Icon name="arrow" className="rotate-90" />
      </Button>
      {!locked && (
        <>
          <Button size="sm" variant="ghost" onClick={() => setRenaming(true)}>
            Rename
          </Button>
          <Button
            size="sm"
            variant="ghost"
            loading={pending}
            onClick={() => act(() => archiveTeamAction(teamId, !archived))}
          >
            {archived ? 'Restore' : 'Archive'}
          </Button>
          <Dialog
            open={renaming}
            onClose={() => setRenaming(false)}
            title={`Rename ${name}`}
            footer={
              <Button type="submit" form={`rename-${teamId}`} loading={saving}>
                Save
              </Button>
            }
          >
            <form id={`rename-${teamId}`} action={rename} noValidate>
              <Field
                id={`team-name-${teamId}`}
                label="Team name"
                error={state.fieldErrors?.name ?? state.error}
              >
                <Input id={`team-name-${teamId}`} name="name" defaultValue={name} maxLength={80} />
              </Field>
            </form>
          </Dialog>
        </>
      )}
    </>
  );
}

export function AddTeamForm() {
  const [state, action, pending] = useActionState<ActionState, FormData>(createTeamAction, {});
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.ok) {
      toast(state.message ?? 'Saved');
      ref.current?.reset();
    }
  }, [state]);
  return (
    <form ref={ref} action={action} className="flex flex-col gap-3 sm:flex-row sm:items-end" noValidate>
      <div className="flex-1">
        <Field id="new-team" label="New team" error={state.fieldErrors?.name ?? state.error}>
          <Input
            id="new-team"
            name="name"
            placeholder="e.g. Hospitality"
            maxLength={80}
            invalid={!!state.fieldErrors?.name}
          />
        </Field>
      </div>
      <Button type="submit" loading={pending}>
        <Icon name="plus" /> Add team
      </Button>
    </form>
  );
}

/** FR-TEAM-008: copy every current assignment to the next term in one go. */
export function RollOverButton({
  next,
  count,
}: {
  next: { startsOn: string; endsOn: string };
  count: number;
}) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState<ActionState, FormData>(rollOverAction, {});
  useEffect(() => {
    if (state.ok) {
      toast(state.message ?? 'Done');
      setOpen(false);
    }
  }, [state]);
  const fe = state.fieldErrors ?? {};
  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)} disabled={count === 0}>
        <Icon name="refresh" /> Roll over to next term
      </Button>
      <BottomSheet
        open={open}
        onClose={() => setOpen(false)}
        title="Roll over to next term"
        description={`Copies all ${count} current team ${count === 1 ? 'role' : 'roles'} to the new term (${termRange(next.startsOn, next.endsOn)} suggested). This term stays as it is; edit only what changes.`}
        footer={
          <Button type="submit" form="rollover-form" block loading={pending}>
            Copy {count} {count === 1 ? 'role' : 'roles'}
          </Button>
        }
      >
        <form id="rollover-form" action={action} className="grid grid-cols-1 gap-5 sm:grid-cols-2" noValidate>
          {state.error && (
            <p
              role="alert"
              className="rounded-input bg-danger-soft px-4 py-3 text-sm font-semibold text-danger sm:col-span-2"
            >
              {state.error}
            </p>
          )}
          <Field id="ro-start" label="New term starts" error={fe.startsOn}>
            <Input
              id="ro-start"
              name="startsOn"
              type="date"
              defaultValue={next.startsOn}
              invalid={!!fe.startsOn}
            />
          </Field>
          <Field id="ro-end" label="New term ends" error={fe.endsOn}>
            <Input id="ro-end" name="endsOn" type="date" defaultValue={next.endsOn} invalid={!!fe.endsOn} />
          </Field>
        </form>
      </BottomSheet>
    </>
  );
}
