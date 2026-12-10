'use server';

import { revalidatePath } from 'next/cache';
import { refreshPublic } from '@/server/refresh';
import { z } from 'zod';
import { getDb } from '@/db';
import { getCurrentActor } from '@/server/auth/session';
import { ForbiddenError, hasPermission } from '@/server/rbac/require';
import { ApprovalError, decide } from '@/server/services/approvals';
import { checkSlug, requestSlug, SlugError, type SlugCheck } from '@/server/services/slugs';

export type SlugState = { ok?: boolean; message?: string; error?: string; suggestions?: string[] };

/** Live availability while typing (FR-SLUG-002). Only for the member's own page or the LT. */
export async function checkSlugAction(
  memberId: number,
  slug: string,
): Promise<SlugCheck | { ok: false; reason: 'forbidden' }> {
  const actor = await getCurrentActor();
  const db = getDb();
  if (!actor || !(await hasPermission(db, actor, 'profile.edit.own', { memberId: Number(memberId) })))
    return { ok: false, reason: 'forbidden' };
  return checkSlug(db, actor.chapterId, Number(memberId), String(slug).slice(0, 60));
}

export async function requestSlugAction(memberId: number, slug: string): Promise<SlugState> {
  try {
    const res = await requestSlug(getDb(), await getCurrentActor(), Number(memberId), String(slug));
    revalidatePath('/app/profile', 'layout');
    revalidatePath('/lt/approvals');
    await refreshPublic({ tags: ['member-pages', 'directory'], memberIds: [Number(memberId)] });
    return {
      ok: true,
      message:
        res.status === 'pending' ? 'Sent to the LT for approval.' : `Your address is now /${res.slug}.`,
    };
  } catch (e) {
    if (e instanceof SlugError) return { error: e.message, suggestions: e.suggestions };
    if (e instanceof ForbiddenError) return { error: 'You don’t have permission to do this.' };
    throw e;
  }
}

export async function decideAction(raw: {
  kind: string;
  id: number;
  approve: boolean;
  reason?: string;
}): Promise<SlugState> {
  try {
    await decide(getDb(), await getCurrentActor(), raw);
    revalidatePath('/lt', 'layout');
    revalidatePath('/app', 'layout');
    await refreshPublic({ tags: ['member-pages', 'directory'] }); // approvals change slugs, pages and testimonials
    return { ok: true, message: raw.approve ? 'Approved.' : 'Rejected.' };
  } catch (e) {
    if (e instanceof ApprovalError) return { error: e.message };
    if (e instanceof ForbiddenError)
      return { error: 'You can’t approve your own request. Another LT member needs to.' };
    if (e instanceof z.ZodError) return { error: 'Bad request.' };
    throw e;
  }
}
