import { index, mysqlEnum, mysqlTable, text, varchar } from 'drizzle-orm/mysql-core';
import { users } from './auth';
import { chapters } from './chapters';
import { members } from './members';
import { dt, id, json, ref, timestamps, userRef } from './_shared';

/** Member enquiries (kind=member) and visitor/join enquiries (member_id null): one inbox model (5C). */
export const enquiryStatus = ['new', 'contacted', 'converted', 'visited', 'joined', 'closed'] as const;

export const enquiries = mysqlTable(
  'enquiries',
  {
    id: id(),
    chapterId: ref('chapter_id')
      .notNull()
      .references(() => chapters.id),
    memberId: ref('member_id').references(() => members.id, { onDelete: 'set null' }),
    kind: mysqlEnum('kind', ['member', 'visit', 'join']).notNull(),
    name: varchar('name', { length: 120 }).notNull(),
    phone: varchar('phone', { length: 20 }).notNull(),
    email: varchar('email', { length: 255 }),
    message: text('message'),
    service: varchar('service', { length: 160 }),
    status: mysqlEnum('status', enquiryStatus).notNull().default('new'),
    assignedTo: userRef('assigned_to').references(() => users.id),
    notes: text('notes'),
    sourceUrl: varchar('source_url', { length: 500 }),
    /** Salted hash for rate limiting only; raw IPs are not stored (4A). */
    ipHash: varchar('ip_hash', { length: 64 }),
    ...timestamps(),
  },
  (t) => [
    index('enquiries_member_created_idx').on(t.memberId, t.createdAt),
    index('enquiries_kind_status_idx').on(t.kind, t.status),
  ],
);

export type AnnouncementChannels = { inApp: boolean; push: boolean; email: boolean };

export const announcements = mysqlTable('announcements', {
  id: id(),
  chapterId: ref('chapter_id')
    .notNull()
    .references(() => chapters.id),
  title: varchar('title', { length: 160 }).notNull(),
  body: text('body').notNull(),
  channels: json<AnnouncementChannels>('channels').notNull(),
  sentBy: userRef('sent_by').references(() => users.id),
  sentAt: dt('sent_at'),
  ...timestamps(),
});
