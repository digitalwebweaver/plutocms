import { index, mysqlTable, varchar } from 'drizzle-orm/mysql-core';
import { users } from './auth';
import { chapters } from './chapters';
import { createdAt, id, json, ref, userRef } from './_shared';

/** Append-only audit trail (FR-LT-010, NFR-SEC-011). */
export const auditLogs = mysqlTable(
  'audit_logs',
  {
    id: id(),
    chapterId: ref('chapter_id')
      .notNull()
      .references(() => chapters.id),
    actorUserId: userRef('actor_user_id').references(() => users.id),
    action: varchar('action', { length: 80 }).notNull(),
    targetType: varchar('target_type', { length: 40 }),
    targetId: varchar('target_id', { length: 64 }),
    before: json<unknown>('before'),
    after: json<unknown>('after'),
    ip: varchar('ip', { length: 64 }),
    userAgent: varchar('user_agent', { length: 500 }),
    createdAt: createdAt(),
  },
  (t) => [
    index('audit_logs_target_idx').on(t.targetType, t.targetId),
    index('audit_logs_actor_created_idx').on(t.actorUserId, t.createdAt),
  ],
);
