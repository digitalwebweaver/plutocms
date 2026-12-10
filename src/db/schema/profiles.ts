import {
  boolean,
  decimal,
  index,
  mysqlEnum,
  mysqlTable,
  smallint,
  text,
  tinyint,
  uniqueIndex,
  varchar,
} from 'drizzle-orm/mysql-core';
import { users } from './auth';
import { media } from './media';
import { members } from './members';
import { createdAt, id, json, ref, timestamps, userRef } from './_shared';

export type ProfileContact = {
  phones: { number: string; label?: string; public: boolean; whatsapp?: boolean }[];
  email?: string;
  emailPublic: boolean;
  /** Optional "Book appointment" link (FR-SITE-004). */
  bookingUrl?: string;
};
export type ProfileAddress = {
  line1?: string;
  line2?: string;
  area?: string;
  city?: string;
  state?: string;
  pincode?: string;
  mapUrl?: string;
};
export type ProfileHours = { day: number; open: string; close: string; closed?: boolean }[];
export type FaqItem = { q: string; a: string };

/** One draft and one published row per member (3E); public pages read only state='published'. */
export const profiles = mysqlTable(
  'profiles',
  {
    id: id(),
    memberId: ref('member_id')
      .notNull()
      .references(() => members.id, { onDelete: 'cascade' }),
    state: mysqlEnum('state', ['draft', 'published']).notNull(),
    /** Hero images (FR-SITE section 1); variants live under the media row's key. */
    avatarMediaId: ref('avatar_media_id').references(() => media.id, { onDelete: 'set null' }),
    logoMediaId: ref('logo_media_id').references(() => media.id, { onDelete: 'set null' }),
    coverMediaId: ref('cover_media_id').references(() => media.id, { onDelete: 'set null' }),
    designation: varchar('designation', { length: 120 }),
    tagline: varchar('tagline', { length: 160 }),
    aboutBusiness: text('about_business'),
    aboutMember: text('about_member'),
    yearsExperience: smallint('years_experience', { unsigned: true }),
    qualifications: varchar('qualifications', { length: 500 }),
    foundedYear: smallint('founded_year', { unsigned: true }),
    teamSize: varchar('team_size', { length: 40 }),
    serviceAreas: json<string[]>('service_areas'),
    languages: json<string[]>('languages'),
    contact: json<ProfileContact>('contact'),
    address: json<ProfileAddress>('address'),
    geoLat: decimal('geo_lat', { precision: 9, scale: 6 }),
    geoLng: decimal('geo_lng', { precision: 9, scale: 6 }),
    hours: json<ProfileHours>('hours'),
    themeLayout: varchar('theme_layout', { length: 40 }),
    themeAccent: varchar('theme_accent', { length: 20 }),
    seoTitle: varchar('seo_title', { length: 70 }),
    seoDescription: varchar('seo_description', { length: 170 }),
    summary: text('summary'),
    faq: json<FaqItem[]>('faq'),
    hideBadges: boolean('hide_badges').notNull().default(false),
    sectionOrder: json<string[]>('section_order'),
    ...timestamps(),
  },
  (t) => [uniqueIndex('profiles_member_state_uq').on(t.memberId, t.state)],
);

const profileId = () =>
  ref('profile_id')
    .notNull()
    .references(() => profiles.id, { onDelete: 'cascade' });

export const profileSections = mysqlTable(
  'profile_sections',
  {
    id: id(),
    profileId: profileId(),
    type: varchar('type', { length: 40 }).notNull(),
    visible: boolean('visible').notNull().default(true),
    position: smallint('position', { unsigned: true }).notNull().default(0),
    /** Validated by a Zod schema per section type (3C). */
    content: json<Record<string, unknown>>('content'),
    ...timestamps(),
  },
  (t) => [
    uniqueIndex('profile_sections_profile_type_uq').on(t.profileId, t.type),
    index('profile_sections_profile_pos_idx').on(t.profileId, t.position),
  ],
);

/** Last 10 published snapshots per member (FR-APP-008, pruned by versions.prune). */
export const profileVersions = mysqlTable(
  'profile_versions',
  {
    id: id(),
    memberId: ref('member_id')
      .notNull()
      .references(() => members.id, { onDelete: 'cascade' }),
    snapshot: json<Record<string, unknown>>('snapshot').notNull(),
    publishedBy: userRef('published_by').references(() => users.id),
    publishedAt: createdAt(),
  },
  (t) => [index('profile_versions_member_idx').on(t.memberId, t.publishedAt)],
);

export const services = mysqlTable(
  'services',
  {
    id: id(),
    profileId: profileId(),
    title: varchar('title', { length: 120 }).notNull(),
    description: text('description'),
    /** Free text such as "₹2,500 onwards"; empty means "Price on request". */
    priceText: varchar('price_text', { length: 60 }),
    imageMediaId: ref('image_media_id').references(() => media.id, { onDelete: 'set null' }),
    position: smallint('position', { unsigned: true }).notNull().default(0),
    ...timestamps(),
  },
  (t) => [index('services_profile_idx').on(t.profileId, t.position)],
);

export const socialLinks = mysqlTable(
  'social_links',
  {
    id: id(),
    profileId: profileId(),
    platform: varchar('platform', { length: 30 }).notNull(),
    url: varchar('url', { length: 500 }).notNull(),
    position: smallint('position', { unsigned: true }).notNull().default(0),
    ...timestamps(),
  },
  (t) => [index('social_links_profile_idx').on(t.profileId)],
);

/** Public only after LT approval (FR-LT-003). */
export const testimonials = mysqlTable(
  'testimonials',
  {
    id: id(),
    profileId: profileId(),
    authorName: varchar('author_name', { length: 120 }).notNull(),
    company: varchar('company', { length: 160 }),
    quote: text('quote').notNull(),
    rating: tinyint('rating', { unsigned: true }),
    photoMediaId: ref('photo_media_id').references(() => media.id, { onDelete: 'set null' }),
    status: mysqlEnum('status', ['pending', 'approved', 'rejected']).notNull().default('pending'),
    approvedBy: userRef('approved_by').references(() => users.id),
    ...timestamps(),
  },
  (t) => [index('testimonials_profile_status_idx').on(t.profileId, t.status)],
);
