import { mysqlTable, varchar } from 'drizzle-orm/mysql-core';
import { id, ref, timestamps } from './_shared';

export const chapters = mysqlTable('chapters', {
  id: id(),
  name: varchar('name', { length: 120 }).notNull(),
  /** Request host that resolves to this chapter (getChapter(), plan/04 tenancy). */
  domain: varchar('domain', { length: 190 }).notNull().unique(),
  /** media.id of the logo. No FK: media references chapters, so this avoids a circular constraint. */
  logoMediaId: ref('logo_media_id'),
  meetingDay: varchar('meeting_day', { length: 40 }),
  meetingTime: varchar('meeting_time', { length: 20 }),
  venue: varchar('venue', { length: 255 }),
  timezone: varchar('timezone', { length: 64 }).notNull().default('Asia/Kolkata'),
  ...timestamps(),
});
