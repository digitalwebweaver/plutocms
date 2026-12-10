import { date, index, mysqlEnum, mysqlTable, varchar } from 'drizzle-orm/mysql-core';
import { users } from './auth';
import { chapters } from './chapters';
import { id, ref, timestamps, userRef } from './_shared';

export const ltRoles = ['president', 'vice_president', 'secretary', 'treasurer'] as const;
export type LtRole = (typeof ltRoles)[number];

/**
 * LT access comes from an active term (ROLE-001). One person may hold two terms at once,
 * e.g. secretary + treasurer (open decision Q9).
 */
export const ltTerms = mysqlTable(
  'lt_terms',
  {
    id: id(),
    chapterId: ref('chapter_id')
      .notNull()
      .references(() => chapters.id),
    userId: varchar('user_id', { length: 36 })
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    role: mysqlEnum('role', ltRoles).notNull(),
    startsOn: date('starts_on', { mode: 'string' }).notNull(),
    endsOn: date('ends_on', { mode: 'string' }).notNull(),
    createdBy: userRef('created_by').references(() => users.id),
    ...timestamps(),
  },
  (t) => [index('lt_terms_user_ends_idx').on(t.userId, t.endsOn)],
);
