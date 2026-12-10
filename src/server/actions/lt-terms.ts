'use server';

import { revalidatePath, revalidateTag } from 'next/cache';
import { z } from 'zod';
import { getDb } from '@/db';
import { getCurrentActor } from '@/server/auth/session';
import { ForbiddenError } from '@/server/rbac/require';
import { createTerm, endTerm, TermError, type TermInput } from '@/server/services/lt-terms';

export type TermFormState = {
  status?: 201 | 400 | 403;
  error?: string;
  fieldErrors?: Partial<Record<keyof TermInput, string>>;
};

function toState(e: unknown): TermFormState {
  if (e instanceof ForbiddenError)
    return { status: 403, error: 'Only the President or Super Admin can manage LT terms.' };
  if (e instanceof TermError)
    return {
      status: 400,
      error: e.field ? undefined : e.message,
      fieldErrors: e.field ? { [e.field]: e.message } : undefined,
    };
  if (e instanceof z.ZodError) {
    const f = e.flatten().fieldErrors as Partial<Record<keyof TermInput, string[]>>;
    return { status: 400, fieldErrors: Object.fromEntries(Object.entries(f).map(([k, v]) => [k, v?.[0]])) };
  }
  throw e;
}

/** Create an LT term (FR-LT-009). Permission is enforced inside the service. */
export async function createTermAction(_prev: TermFormState, formData: FormData): Promise<TermFormState> {
  try {
    await createTerm(getDb(), await getCurrentActor(), Object.fromEntries(formData));
  } catch (e) {
    return toState(e);
  }
  revalidatePath('/lt/terms');
  revalidateTag('member-pages'); // LT badges on public pages
  return { status: 201 };
}

export async function endTermAction(termId: number): Promise<TermFormState> {
  try {
    await endTerm(getDb(), await getCurrentActor(), z.number().int().positive().parse(termId));
  } catch (e) {
    return toState(e);
  }
  revalidatePath('/lt/terms');
  revalidateTag('member-pages'); // LT badges on public pages
  revalidatePath('/lt');
  return { status: 201 };
}
