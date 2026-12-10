'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { getDb } from '@/db';
import { getCurrentActor } from '@/server/auth/session';
import { ForbiddenError } from '@/server/rbac/require';
import { EnquiryError, setLeadStatus } from '@/server/services/enquiries';

/** FR-APP-014: new / contacted / converted. */
export async function setLeadStatusAction(
  id: number,
  status: string,
): Promise<{ ok?: boolean; error?: string }> {
  try {
    await setLeadStatus(getDb(), await getCurrentActor(), Number(id), status);
  } catch (e) {
    if (e instanceof ForbiddenError || e instanceof EnquiryError)
      return { error: 'You can’t change this enquiry.' };
    if (e instanceof z.ZodError) return { error: 'Unknown status.' };
    throw e;
  }
  revalidatePath('/app', 'layout');
  return { ok: true };
}
