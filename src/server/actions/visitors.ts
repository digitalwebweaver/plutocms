'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { getDb } from '@/db';
import { getCurrentActor } from '@/server/auth/session';
import { ForbiddenError } from '@/server/rbac/require';
import { updateVisitor, VisitorError } from '@/server/services/visitors';
import type { ActionState } from './members';

/** FR-LT-004: save status, assignee and notes of a visitor/join request. */
export async function updateVisitorAction(
  id: number,
  _prev: ActionState,
  fd: FormData,
): Promise<ActionState> {
  try {
    await updateVisitor(getDb(), await getCurrentActor(), Number(id), {
      status: fd.get('status'),
      assignedTo: fd.get('assignedTo') ?? '',
      notes: fd.get('notes') ?? '',
    });
  } catch (e) {
    if (e instanceof ForbiddenError) return { error: 'You don’t have permission to do this.' };
    if (e instanceof VisitorError)
      return e.field ? { fieldErrors: { [e.field]: e.message } } : { error: e.message };
    if (e instanceof z.ZodError)
      return { fieldErrors: Object.fromEntries(e.issues.map((i) => [String(i.path[0]), i.message])) };
    throw e;
  }
  revalidatePath('/lt/visitors');
  revalidatePath(`/lt/visitors/${Number(id)}`);
  revalidatePath('/lt');
  return { ok: true, message: 'Saved' };
}
