import { date, index, int, mysqlEnum, mysqlTable, uniqueIndex, varchar } from 'drizzle-orm/mysql-core';
import { members } from './members';
import { createdAt, id, ref } from './_shared';

export const pageEventTypes = [
  'view',
  'call',
  'whatsapp',
  'email',
  'directions',
  'vcard',
  'share',
  'enquiry',
] as const;

/** Raw first-party events: append-only, purged after 90 days by analytics.rollup. */
export const pageEvents = mysqlTable(
  'page_events',
  {
    id: id(),
    memberId: ref('member_id')
      .notNull()
      .references(() => members.id, { onDelete: 'cascade' }),
    type: mysqlEnum('type', pageEventTypes).notNull(),
    referrerCategory: varchar('referrer_category', { length: 30 }),
    visitorHash: varchar('visitor_hash', { length: 64 }),
    createdAt: createdAt(),
  },
  (t) => [index('page_events_member_type_created_idx').on(t.memberId, t.type, t.createdAt)],
);

export const pageEventDaily = mysqlTable(
  'page_event_daily',
  {
    id: id(),
    memberId: ref('member_id')
      .notNull()
      .references(() => members.id, { onDelete: 'cascade' }),
    day: date('day', { mode: 'string' }).notNull(),
    type: mysqlEnum('type', pageEventTypes).notNull(),
    count: int('count', { unsigned: true }).notNull().default(0),
    uniques: int('uniques', { unsigned: true }).notNull().default(0),
  },
  (t) => [uniqueIndex('page_event_daily_member_day_type_uq').on(t.memberId, t.day, t.type)],
);
