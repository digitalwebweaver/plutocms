'use server';

import type { Route } from 'next';
import { revalidatePath, revalidateTag } from 'next/cache';
import { z } from 'zod';
import { getDb } from '@/db';
import { getCurrentActor } from '@/server/auth/session';
import { ForbiddenError } from '@/server/rbac/require';
import {
  addAssignment,
  createTeam,
  endAssignment,
  moveTeam,
  renameTeam,
  rollOver,
  setTeamArchived,
  TeamError,
} from '@/server/services/teams';
import type { ActionState } from './members';

function toState(e: unknown): ActionState {
  if (e instanceof ForbiddenError) return { error: 'You don’t have permission to do this.' };
  if (e instanceof TeamError)
    return e.field ? { fieldErrors: { [e.field]: e.message } } : { error: e.message };
  if (e instanceof z.ZodError)
    return { fieldErrors: Object.fromEntries(e.issues.map((i) => [String(i.path[0] ?? 'form'), i.message])) };
  throw e;
}

const form = (fd: FormData) => Object.fromEntries([...fd.entries()].filter(([, v]) => typeof v === 'string'));

async function run(fn: () => Promise<unknown>, message: string, teamId?: number): Promise<ActionState> {
  try {
    await fn();
  } catch (e) {
    return toState(e);
  }
  revalidatePath('/lt/teams');
  revalidateTag('member-pages'); // badges and chapter service on public pages
  if (teamId) revalidatePath(`/lt/teams/${teamId}` as Route);
  revalidatePath('/lt/members/[id]', 'page');
  return { ok: true, message };
}

export async function createTeamAction(_p: ActionState, fd: FormData) {
  return run(async () => createTeam(getDb(), await getCurrentActor(), form(fd)), 'Team added.');
}

export async function renameTeamAction(teamId: number, _p: ActionState, fd: FormData) {
  return run(
    async () => renameTeam(getDb(), await getCurrentActor(), teamId, form(fd)),
    'Team renamed.',
    teamId,
  );
}

export async function moveTeamAction(teamId: number, dir: 'up' | 'down') {
  return run(
    async () => moveTeam(getDb(), await getCurrentActor(), teamId, dir === 'up' ? 'up' : 'down'),
    'Moved.',
  );
}

export async function archiveTeamAction(teamId: number, archived: boolean) {
  return run(
    async () => setTeamArchived(getDb(), await getCurrentActor(), teamId, !!archived),
    archived ? 'Team archived.' : 'Team restored.',
    teamId,
  );
}

export async function addAssignmentAction(teamId: number, _p: ActionState, fd: FormData) {
  return run(
    async () => addAssignment(getDb(), await getCurrentActor(), teamId, form(fd)),
    'Added to the team.',
    teamId,
  );
}

export async function endAssignmentAction(assignmentId: number, teamId: number) {
  return run(
    async () => endAssignment(getDb(), await getCurrentActor(), assignmentId),
    'Removed from the team.',
    teamId,
  );
}

export async function rollOverAction(_p: ActionState, fd: FormData): Promise<ActionState> {
  let res = { copied: 0, skipped: 0 };
  const state = await run(async () => {
    res = await rollOver(getDb(), await getCurrentActor(), form(fd));
  }, '');
  if (!state.ok) return state;
  return {
    ok: true,
    message: `Copied ${res.copied} ${res.copied === 1 ? 'assignment' : 'assignments'} to the new term${res.skipped ? ` (${res.skipped} already there)` : ''}.`,
  };
}
