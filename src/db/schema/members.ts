import { date, index, mysqlEnum, mysqlTable, tinyint, uniqueIndex, varchar } from 'drizzle-orm/mysql-core';
import { users } from './auth';
import { chapters } from './chapters';
import { createdAt, dt, id, ref, timestamps, userRef } from './_shared';

export const categories = mysqlTable(
  'categories',
  {
    id: id(),
    chapterId: ref('chapter_id')
      .notNull()
      .references(() => chapters.id),
    name: varchar('name', { length: 120 }).notNull(),
    slug: varchar('slug', { length: 80 }).notNull(),
    /** schema.org type for structured data (FR-SEO-005), e.g. MedicalBusiness. */
    schemaType: varchar('schema_type', { length: 60 }).notNull().default('LocalBusiness'),
    ...timestamps(),
  },
  (t) => [uniqueIndex('categories_chapter_slug_uq').on(t.chapterId, t.slug)],
);

/** A member who leaves is `deactivated`: page hidden (410), data kept; rejoining = reactivate (Q6). */
export const memberStatus = ['active', 'on_hold', 'suspended', 'deactivated'] as const;
export const membershipStatus = ['active', 'expiring_soon', 'expired', 'on_hold'] as const;

/**
 * Member record. registered_on, expires_on and membership_status are private (FR-MSHIP-004):
 * public queries must never select them (public-profile service allow-list).
 */
export const members = mysqlTable(
  'members',
  {
    id: id(),
    chapterId: ref('chapter_id')
      .notNull()
      .references(() => chapters.id),
    userId: varchar('user_id', { length: 36 })
      .notNull()
      .unique()
      .references(() => users.id),
    businessName: varchar('business_name', { length: 160 }).notNull(),
    categoryId: ref('category_id').references(() => categories.id, { onDelete: 'set null' }),
    city: varchar('city', { length: 80 }),
    /** Null until the first slug is approved; /m/<id> works meanwhile (FR-SLUG-004). Case-insensitive via collation. */
    slug: varchar('slug', { length: 40 }),
    status: mysqlEnum('status', memberStatus).notNull().default('active'),
    registeredOn: date('registered_on', { mode: 'string' }),
    expiresOn: date('expires_on', { mode: 'string' }),
    membershipStatus: mysqlEnum('membership_status', membershipStatus),
    publishedAt: dt('published_at'),
    completeness: tinyint('completeness', { unsigned: true }).notNull().default(0),
    ...timestamps(),
  },
  (t) => [
    uniqueIndex('members_chapter_slug_uq').on(t.chapterId, t.slug),
    index('members_expires_idx').on(t.expiresOn),
    index('members_status_idx').on(t.status),
  ],
);

export const membershipRenewals = mysqlTable(
  'membership_renewals',
  {
    id: id(),
    memberId: ref('member_id')
      .notNull()
      .references(() => members.id, { onDelete: 'cascade' }),
    previousExpiresOn: date('previous_expires_on', { mode: 'string' }),
    newExpiresOn: date('new_expires_on', { mode: 'string' }).notNull(),
    note: varchar('note', { length: 500 }),
    renewedBy: userRef('renewed_by').references(() => users.id),
    renewedAt: createdAt(),
  },
  (t) => [index('membership_renewals_member_idx').on(t.memberId)],
);

/** Old slugs stay unique forever, so they are never reassigned (FR-SLUG-005). */
export const slugHistory = mysqlTable(
  'slug_history',
  {
    id: id(),
    memberId: ref('member_id')
      .notNull()
      .references(() => members.id, { onDelete: 'cascade' }),
    oldSlug: varchar('old_slug', { length: 40 }).notNull().unique(),
    newSlug: varchar('new_slug', { length: 40 }).notNull(),
    changedAt: createdAt(),
  },
  (t) => [index('slug_history_member_idx').on(t.memberId)],
);
