import { index, mysqlEnum, mysqlTable, varchar } from 'drizzle-orm/mysql-core';
import { users } from './auth';
import { chapters } from './chapters';
import { members } from './members';
import { dt, id, json, ref, timestamps, userRef } from './_shared';

/** LT approval queue (FR-LT-001): slugs, first publish, testimonials. */
export const approvals = mysqlTable(
  'approvals',
  {
    id: id(),
    chapterId: ref('chapter_id')
      .notNull()
      .references(() => chapters.id),
    memberId: ref('member_id')
      .notNull()
      .references(() => members.id, { onDelete: 'cascade' }),
    type: mysqlEnum('type', ['slug', 'first_publish', 'testimonial']).notNull(),
    payload: json<Record<string, unknown>>('payload'),
    status: mysqlEnum('status', ['pending', 'approved', 'rejected']).notNull().default('pending'),
    requestedBy: userRef('requested_by').references(() => users.id),
    decidedBy: userRef('decided_by').references(() => users.id),
    decidedAt: dt('decided_at'),
    reason: varchar('reason', { length: 500 }),
    ...timestamps(),
  },
  (t) => [
    index('approvals_status_type_idx').on(t.status, t.type),
    index('approvals_member_idx').on(t.memberId),
  ],
);
