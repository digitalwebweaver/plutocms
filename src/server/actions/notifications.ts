'use server';

import { and, eq, isNull } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { getDb } from '@/db';
import { userNotifications, users } from '@/db/schema';
import { getCurrentActor } from '@/server/auth/session';
import { ForbiddenError } from '@/server/rbac/require';
import { sendAnnouncement } from '@/server/services/announcements';
import { removeSubscription, saveSubscription } from '@/server/services/push';

type Result = { ok?: boolean; error?: string; message?: string; fieldErrors?: Record<string, string> };

async function me() {
  const actor = await getCurrentActor();
  if (!actor) throw new ForbiddenError('profile.edit.own');
  return actor;
}

/** FR-APP-016: this device allowed push. */
export async function savePushAction(sub: unknown): Promise<Result> {
  try {
    await saveSubscription(getDb(), (await me()).userId, sub);
    return { ok: true };
  } catch {
    return { error: 'Couldn’t turn on notifications on this device.' };
  }
}

export async function removePushAction(endpoint: string): Promise<Result> {
  await removeSubscription(getDb(), (await me()).userId, String(endpoint).slice(0, 500));
  return { ok: true };
}

/** FR-NOTIF-013: announcements are the only email a member can switch off. */
export async function setAnnouncementEmailsAction(on: boolean): Promise<Result> {
  await getDb()
    .update(users)
    .set({ announcementEmails: !!on })
    .where(eq(users.id, (await me()).userId));
  revalidatePath('/app/notifications');
  return { ok: true };
}

export async function markAllReadAction(): Promise<Result> {
  await getDb()
    .update(userNotifications)
    .set({ readAt: new Date() })
    .where(and(eq(userNotifications.userId, (await me()).userId), isNull(userNotifications.readAt)));
  revalidatePath('/app', 'layout');
  return { ok: true };
}

/** FR-LT-005. */
export async function sendAnnouncementAction(_p: Result, fd: FormData): Promise<Result> {
  try {
    const res = await sendAnnouncement(getDb(), await getCurrentActor(), {
      title: String(fd.get('title') ?? ''),
      body: String(fd.get('body') ?? ''),
      push: fd.get('push') === 'on',
      email: fd.get('email') === 'on',
    });
    revalidatePath('/lt/announcements');
    return { ok: true, message: `Sent to ${res.recipients} ${res.recipients === 1 ? 'member' : 'members'}.` };
  } catch (e) {
    if (e instanceof ForbiddenError) return { error: 'You don’t have permission to send announcements.' };
    if (e instanceof z.ZodError)
      return { fieldErrors: Object.fromEntries(e.issues.map((i) => [String(i.path[0]), i.message])) };
    throw e;
  }
}
