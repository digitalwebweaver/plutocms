import { mysqlTable, smallint, uniqueIndex, varchar } from 'drizzle-orm/mysql-core';
import { users } from './auth';
import { chapters } from './chapters';
import { id, json, ref, timestamps, userRef } from './_shared';

/** Editable chapter home page blocks (FR-CHAP-001). */
export const chapterContentBlocks = mysqlTable(
  'chapter_content_blocks',
  {
    id: id(),
    chapterId: ref('chapter_id')
      .notNull()
      .references(() => chapters.id),
    blockKey: varchar('block_key', { length: 60 }).notNull(),
    content: json<Record<string, unknown>>('content'),
    position: smallint('position', { unsigned: true }).notNull().default(0),
    updatedBy: userRef('updated_by').references(() => users.id),
    ...timestamps(),
  },
  (t) => [uniqueIndex('chapter_content_blocks_chapter_key_uq').on(t.chapterId, t.blockKey)],
);

/** One row per setting key; defaults live in src/server/settings/defaults.ts (FR-SET). */
export const settings = mysqlTable(
  'settings',
  {
    id: id(),
    chapterId: ref('chapter_id')
      .notNull()
      .references(() => chapters.id),
    group: varchar('group', { length: 40 }).notNull(),
    key: varchar('key', { length: 80 }).notNull(),
    value: json<unknown>('value'),
    updatedBy: userRef('updated_by').references(() => users.id),
    ...timestamps(),
  },
  (t) => [uniqueIndex('settings_chapter_group_key_uq').on(t.chapterId, t.group, t.key)],
);
