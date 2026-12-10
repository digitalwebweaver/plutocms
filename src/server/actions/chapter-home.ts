'use server';

import { revalidatePath, revalidateTag } from 'next/cache';
import { z } from 'zod';
import { getDb } from '@/db';
import { getCurrentActor } from '@/server/auth/session';
import { ForbiddenError } from '@/server/rbac/require';
import { saveBlock } from '@/server/services/chapter-home';
import type { ActionState } from './members';

/** FR-CHAP-002: save one home-page block; errors are keyed by field path (e.g. `items.0.title`). */
export async function saveHomeBlockAction(key: string, content: unknown): Promise<ActionState> {
  try {
    await saveBlock(getDb(), await getCurrentActor(), key, content);
  } catch (e) {
    if (e instanceof ForbiddenError) return { error: 'You don’t have permission to edit the chapter page.' };
    if (e instanceof z.ZodError)
      return {
        error: 'Please check the highlighted fields.',
        fieldErrors: Object.fromEntries(e.issues.map((i) => [i.path.join('.'), i.message])),
      };
    throw e;
  }
  revalidateTag('chapter-home');
  revalidatePath('/');
  return { ok: true, message: 'Saved' };
}
