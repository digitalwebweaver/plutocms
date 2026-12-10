// Better Auth tables (fields required by better-auth 1.7: user, session, account, verification, twoFactor)
// plus the project's own user columns (plan/02). Property names are what Better Auth's Drizzle adapter reads.
import {
  boolean,
  index,
  int,
  mysqlEnum,
  mysqlTable,
  text,
  uniqueIndex,
  varchar,
} from 'drizzle-orm/mysql-core';
import { chapters } from './chapters';
import { dt, id, json, ref, timestamps, userRef } from './_shared';

export const userStatus = ['invited', 'active', 'suspended', 'deactivated'] as const;

export type NotificationPrefs = { announcementEmail: boolean; push: boolean };

export const users = mysqlTable(
  'users',
  {
    id: varchar('id', { length: 36 }).primaryKey(),
    chapterId: ref('chapter_id')
      .notNull()
      .references(() => chapters.id),
    name: varchar('name', { length: 120 }).notNull(),
    /** Unique per chapter (plan/02). Better Auth only looks users up by email; it doesn't need a global index. */
    email: varchar('email', { length: 255 }).notNull(),
    emailVerified: boolean('email_verified').notNull().default(false),
    /** Set by an SES hard bounce or complaint (FR-NOTIF-009): emails stop until the address changes. */
    emailBouncedAt: dt('email_bounced_at'),
    /** FR-NOTIF-013: announcements are the only email a member can turn off. */
    announcementEmails: boolean('announcement_emails').notNull().default(true),
    image: varchar('image', { length: 500 }),
    /** Unique when present; used for mobile + password login (FR-AUTH-001). */
    mobile: varchar('mobile', { length: 20 }).unique(),
    status: mysqlEnum('status', userStatus).notNull().default('invited'),
    isSuperAdmin: boolean('is_super_admin').notNull().default(false),
    twoFactorEnabled: boolean('two_factor_enabled').notNull().default(false),
    notificationPrefs: json<NotificationPrefs>('notification_prefs'),
    /** Where enquiry and notification emails go; falls back to email (FR-NOTIF business rule). */
    notificationEmail: varchar('notification_email', { length: 255 }),
    consentAt: dt('consent_at'),
    lastLoginAt: dt('last_login_at'),
    ...timestamps(),
  },
  (t) => [
    uniqueIndex('users_chapter_email_uq').on(t.chapterId, t.email),
    index('users_status_idx').on(t.status),
  ],
);

const userId = () =>
  varchar('user_id', { length: 36 })
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' });

export const sessions = mysqlTable(
  'sessions',
  {
    id: varchar('id', { length: 36 }).primaryKey(),
    expiresAt: dt('expires_at').notNull(),
    token: varchar('token', { length: 255 }).notNull().unique(),
    ipAddress: varchar('ip_address', { length: 64 }),
    userAgent: text('user_agent'),
    userId: userId(),
    ...timestamps(),
  },
  (t) => [index('sessions_user_idx').on(t.userId)],
);

export const accounts = mysqlTable(
  'accounts',
  {
    id: varchar('id', { length: 36 }).primaryKey(),
    accountId: varchar('account_id', { length: 255 }).notNull(),
    providerId: varchar('provider_id', { length: 64 }).notNull(),
    userId: userId(),
    accessToken: text('access_token'),
    refreshToken: text('refresh_token'),
    idToken: text('id_token'),
    accessTokenExpiresAt: dt('access_token_expires_at'),
    refreshTokenExpiresAt: dt('refresh_token_expires_at'),
    scope: text('scope'),
    /** Argon2id hash (FR-AUTH-001). */
    password: text('password'),
    ...timestamps(),
  },
  (t) => [index('accounts_user_idx').on(t.userId)],
);

export const verifications = mysqlTable(
  'verifications',
  {
    id: varchar('id', { length: 36 }).primaryKey(),
    identifier: varchar('identifier', { length: 255 }).notNull(),
    value: text('value').notNull(),
    expiresAt: dt('expires_at').notNull(),
    ...timestamps(),
  },
  (t) => [index('verifications_identifier_idx').on(t.identifier)],
);

export const twoFactors = mysqlTable(
  'two_factors',
  {
    id: varchar('id', { length: 36 }).primaryKey(),
    secret: varchar('secret', { length: 255 }).notNull(),
    backupCodes: text('backup_codes').notNull(),
    userId: userId(),
    verified: boolean('verified').notNull().default(false),
    failedVerificationCount: int('failed_verification_count').notNull().default(0),
    lockedUntil: dt('locked_until'),
    ...timestamps(),
  },
  (t) => [index('two_factors_user_idx').on(t.userId), index('two_factors_secret_idx').on(t.secret)],
);

/** Invite links (FR-AUTH-004). Token stored as SHA-256 hex, never in plain text. */
export const invites = mysqlTable(
  'invites',
  {
    id: id(),
    userId: userId(),
    tokenHash: varchar('token_hash', { length: 64 }).notNull().unique(),
    expiresAt: dt('expires_at').notNull(),
    acceptedAt: dt('accepted_at'),
    invitedBy: userRef('invited_by').references(() => users.id),
    ...timestamps(),
  },
  (t) => [index('invites_user_idx').on(t.userId)],
);
