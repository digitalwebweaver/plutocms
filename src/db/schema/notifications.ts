import { index, mysqlEnum, mysqlTable, text, uniqueIndex, varchar } from 'drizzle-orm/mysql-core';
import { users } from './auth';
import { chapters } from './chapters';
import { dt, id, json, ref, timestamps, userRef } from './_shared';

export const notificationStatus = ['queued', 'sent', 'delivered', 'bounced', 'failed', 'suppressed'] as const;

/** Every email, including suppressed ones (FR-NOTIF-009, 4B). */
export const notificationLog = mysqlTable(
  'notification_log',
  {
    id: id(),
    type: varchar('type', { length: 40 }).notNull(),
    recipientUserId: userRef('recipient_user_id').references(() => users.id),
    toEmail: varchar('to_email', { length: 255 }),
    status: mysqlEnum('status', notificationStatus).notNull().default('queued'),
    providerMessageId: varchar('provider_message_id', { length: 255 }),
    /** "Send at most once" key, e.g. expiry:<member>:<expires_on>:<days> (FR-NOTIF-004). */
    dedupeKey: varchar('dedupe_key', { length: 191 }),
    error: text('error'),
    sentAt: dt('sent_at'),
    deliveredAt: dt('delivered_at'),
    ...timestamps(),
  },
  (t) => [
    index('notification_log_type_status_idx').on(t.type, t.status),
    uniqueIndex('notification_log_dedupe_uq').on(t.dedupeKey),
  ],
);

/**
 * Super Admin edits of an email's copy (FR-NOTIF-012). A row exists only for an edited template; without
 * one the email follows src/emails/template-defaults.ts. "Restore defaults" deletes the row.
 */
export const emailTemplates = mysqlTable(
  'email_templates',
  {
    id: id(),
    chapterId: ref('chapter_id')
      .notNull()
      .references(() => chapters.id),
    key: varchar('key', { length: 60 }).notNull(),
    subject: varchar('subject', { length: 200 }).notNull(),
    /** Inbox preview line (6A); empty = the default's. */
    preview: varchar('preview', { length: 200 }).notNull().default(''),
    bodyMd: text('body_md').notNull(),
    updatedBy: userRef('updated_by').references(() => users.id),
    ...timestamps(),
  },
  (t) => [uniqueIndex('email_templates_chapter_key_uq').on(t.chapterId, t.key)],
);

export const pushSubscriptions = mysqlTable(
  'push_subscriptions',
  {
    id: id(),
    userId: varchar('user_id', { length: 36 })
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    endpoint: varchar('endpoint', { length: 500 }).notNull().unique(),
    keys: json<{ p256dh: string; auth: string }>('keys').notNull(),
    ...timestamps(),
  },
  (t) => [index('push_subscriptions_user_idx').on(t.userId)],
);

/** In-app notifications (FR-APP-016, FR-LT-005): what the member sees in the app; push/email are copies. */
export const userNotifications = mysqlTable(
  'user_notifications',
  {
    id: id(),
    userId: varchar('user_id', { length: 36 })
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    kind: varchar('kind', { length: 40 }).notNull(),
    title: varchar('title', { length: 160 }).notNull(),
    body: text('body'),
    link: varchar('link', { length: 300 }),
    readAt: dt('read_at'),
    ...timestamps(),
  },
  (t) => [index('user_notifications_user_created_idx').on(t.userId, t.createdAt)],
);
