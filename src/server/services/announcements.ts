import { and, desc, eq, inArray } from 'drizzle-orm';
import { z } from 'zod';
import type { Db } from '@/db';
import { announcements, members, userNotifications, users } from '@/db/schema';
import { getEnv } from '@/lib/env';
import { getQueue } from '@/jobs/queues';
import type { Actor } from '@/server/auth/actor';
import { requirePermission } from '@/server/rbac/require';
import { audit } from './audit';
import { inApp, notify, push } from './notifications';

/**
 * Announcements (FR-LT-005): a short notice from the LT to all active members, in-app always, plus push
 * and/or email if chosen. Fanned out through the queue in batches of 50 so a big chapter never blocks a
 * request; email preference (FR-NOTIF-013) and suppression apply per member inside notify().
 */

export const BATCH = 50;

export const announcementInput = z.object({
  title: z.string().trim().min(3, 'Give it a title').max(160),
  body: z.string().trim().min(3, 'Write the announcement').max(2000, 'Keep it under 2,000 characters'),
  push: z.boolean().default(true),
  email: z.boolean().default(false),
});

export type AnnouncementBatch = {
  announcementId: number;
  chapterId: number;
  userIds: string[];
  title: string;
  body: string;
  sentBy: string;
  push: boolean;
  email: boolean;
};

/** Active members only: suspended, deactivated and not-yet-joined members get nothing. */
async function recipients(db: Db, chapterId: number) {
  const rows = await db
    .select({ userId: users.id })
    .from(members)
    .innerJoin(users, eq(users.id, members.userId))
    .where(
      and(
        eq(members.chapterId, chapterId),
        inArray(members.status, ['active', 'on_hold']),
        eq(users.status, 'active'),
      ),
    );
  return rows.map((r) => r.userId);
}

export async function sendAnnouncement(db: Db, actor: Actor | null, raw: unknown) {
  const me = await requirePermission(db, actor, 'announcement.send');
  const input = announcementInput.parse(raw);
  const [res] = await db.insert(announcements).values({
    chapterId: me.chapterId,
    title: input.title,
    body: input.body,
    channels: { inApp: true, push: input.push, email: input.email },
    sentBy: me.userId,
    sentAt: new Date(),
  });
  const ids = await recipients(db, me.chapterId);
  for (let i = 0; i < ids.length; i += BATCH) {
    const batch: AnnouncementBatch = {
      announcementId: res.insertId,
      chapterId: me.chapterId,
      userIds: ids.slice(i, i + BATCH),
      title: input.title,
      body: input.body,
      sentBy: me.name,
      push: input.push,
      email: input.email,
    };
    await getQueue('email').add('announcement.batch', batch, {
      attempts: 1,
      removeOnComplete: { age: 86_400 },
    });
  }
  await audit(db, {
    chapterId: me.chapterId,
    actorUserId: me.userId,
    action: 'announcement.sent',
    targetType: 'announcement',
    targetId: res.insertId,
    after: { title: input.title, recipients: ids.length, push: input.push, email: input.email },
  });
  return { id: res.insertId, recipients: ids.length };
}

/** Worker: one batch. Emails carry a dedupe key, so a retried batch never emails anyone twice. */
export async function fanOutAnnouncement(db: Db, b: AnnouncementBatch) {
  const origin = getEnv().BETTER_AUTH_URL.replace(/\/$/, '');
  // A retried batch adds no second in-app notice (the link carries the announcement id).
  const link = `/app/notifications#ann-${b.announcementId}`;
  const have = new Set(
    (
      await db
        .select({ userId: userNotifications.userId })
        .from(userNotifications)
        .where(and(inArray(userNotifications.userId, b.userIds), eq(userNotifications.link, link)))
    ).map((r) => r.userId),
  );
  await inApp(
    db,
    b.userIds.filter((u) => !have.has(u)),
    { kind: 'announcement', title: b.title, body: b.body, link },
  );
  let emailed = 0;
  for (const userId of b.userIds) {
    if (b.push)
      await push(db, userId, {
        title: b.title,
        body: b.body.slice(0, 180),
        url: '/app/notifications',
        tag: `ann-${b.announcementId}`,
      });
    if (b.email) {
      const r = await notify(db, {
        type: 'announcement',
        recipientUserId: userId,
        chapterId: b.chapterId,
        dedupeKey: `ann:${b.announcementId}:${userId}`,
        data: {
          title: b.title,
          preview: b.body.slice(0, 120),
          heading: b.title,
          paragraphs: [b.body, `— ${b.sentBy}, LVB Pluto`],
          button: { label: 'Open the app', href: `${origin}/app/notifications` },
          note: 'You can turn off announcement emails in the app under Profile → Notifications.',
        },
      });
      if (r.status === 'queued') emailed++;
    }
  }
  return { users: b.userIds.length, emailed };
}

export async function listAnnouncements(db: Db, actor: Actor | null) {
  const me = await requirePermission(db, actor, 'announcement.send');
  return db
    .select({
      id: announcements.id,
      title: announcements.title,
      body: announcements.body,
      channels: announcements.channels,
      sentAt: announcements.sentAt,
      by: users.name,
    })
    .from(announcements)
    .leftJoin(users, eq(users.id, announcements.sentBy))
    .where(eq(announcements.chapterId, me.chapterId))
    .orderBy(desc(announcements.sentAt))
    .limit(50);
}
