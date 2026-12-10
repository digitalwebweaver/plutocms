import { and, eq } from 'drizzle-orm';
import * as webpush from 'web-push';
import { z } from 'zod';
import type { Db } from '@/db';
import { pushSubscriptions } from '@/db/schema';
import { getEnv } from '@/lib/env';
import type { PushJob } from './notifications';

/** Web push (FR-APP-016): subscriptions per device, delivery from the worker. */

export const subscriptionInput = z.object({
  endpoint: z
    .url()
    .max(500)
    .refine(
      (u) => u.startsWith('https://') || u.startsWith('http://localhost'),
      'Push endpoints must be https',
    ),
  keys: z.object({ p256dh: z.string().min(20).max(200), auth: z.string().min(8).max(100) }),
});

export async function saveSubscription(db: Db, userId: string, raw: unknown) {
  const sub = subscriptionInput.parse(raw);
  await db
    .insert(pushSubscriptions)
    .values({ userId, endpoint: sub.endpoint, keys: sub.keys })
    .onDuplicateKeyUpdate({ set: { userId, keys: sub.keys } });
}

export async function removeSubscription(db: Db, userId: string, endpoint: string) {
  await db
    .delete(pushSubscriptions)
    .where(and(eq(pushSubscriptions.userId, userId), eq(pushSubscriptions.endpoint, endpoint)));
}

export const pushConfigured = () => {
  const e = getEnv();
  return !!(e.VAPID_PUBLIC_KEY && e.VAPID_PRIVATE_KEY);
};

/** Worker: send to each device; a device the push service says is gone (404/410) is forgotten. */
export async function deliverPush(db: Db, job: PushJob, opts: { agent?: import('node:https').Agent } = {}) {
  const env = getEnv();
  if (!env.VAPID_PUBLIC_KEY || !env.VAPID_PRIVATE_KEY)
    return { sent: 0, removed: 0, skipped: 'not configured' };
  const subs = await db.select().from(pushSubscriptions).where(eq(pushSubscriptions.userId, job.userId));
  let sent = 0;
  let removed = 0;
  for (const s of subs) {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: s.keys }, JSON.stringify(job.payload), {
        vapidDetails: {
          subject: env.VAPID_SUBJECT,
          publicKey: env.VAPID_PUBLIC_KEY,
          privateKey: env.VAPID_PRIVATE_KEY,
        },
        TTL: 24 * 3600,
        urgency: 'normal',
        ...(opts.agent ? { agent: opts.agent } : {}), // tests: a local HTTPS push service
      });
      sent++;
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) {
        await db.delete(pushSubscriptions).where(eq(pushSubscriptions.id, s.id));
        removed++;
      } else throw e;
    }
  }
  return { sent, removed };
}
