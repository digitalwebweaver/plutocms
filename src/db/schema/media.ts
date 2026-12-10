import { index, int, mysqlEnum, mysqlTable, varchar } from 'drizzle-orm/mysql-core';
import { chapters } from './chapters';
import { members } from './members';
import { id, ref, timestamps } from './_shared';

export const mediaKinds = ['avatar', 'logo', 'cover', 'gallery', 'certificate', 'pdf', 'service'] as const;

export const media = mysqlTable(
  'media',
  {
    id: id(),
    chapterId: ref('chapter_id')
      .notNull()
      .references(() => chapters.id),
    ownerMemberId: ref('owner_member_id').references(() => members.id, { onDelete: 'set null' }),
    kind: mysqlEnum('kind', mediaKinds).notNull(),
    /** Random key in R2 (NFR-SEC-006). */
    r2Key: varchar('r2_key', { length: 255 }).notNull().unique(),
    width: int('width', { unsigned: true }),
    height: int('height', { unsigned: true }),
    bytes: int('bytes', { unsigned: true }),
    mime: varchar('mime', { length: 80 }),
    altText: varchar('alt_text', { length: 255 }),
    visibility: mysqlEnum('visibility', ['draft', 'public']).notNull().default('draft'),
    ...timestamps(),
  },
  (t) => [index('media_owner_idx').on(t.ownerMemberId)],
);
