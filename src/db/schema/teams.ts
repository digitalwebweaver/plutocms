import { date, index, mysqlEnum, mysqlTable, smallint, uniqueIndex, varchar } from 'drizzle-orm/mysql-core';
import { chapters } from './chapters';
import { members } from './members';
import { dt, id, ref, timestamps } from './_shared';

/** Chapter teams give badges only, no permissions (FR-TEAM-011). */
export const chapterTeams = mysqlTable(
  'chapter_teams',
  {
    id: id(),
    chapterId: ref('chapter_id')
      .notNull()
      .references(() => chapters.id),
    name: varchar('name', { length: 80 }).notNull(),
    description: varchar('description', { length: 255 }),
    leadTitle: varchar('lead_title', { length: 80 }),
    memberTitle: varchar('member_title', { length: 80 }),
    position: smallint('position', { unsigned: true }).notNull().default(0),
    archivedAt: dt('archived_at'),
    ...timestamps(),
  },
  (t) => [uniqueIndex('chapter_teams_chapter_name_uq').on(t.chapterId, t.name)],
);

export const teamAssignments = mysqlTable(
  'team_assignments',
  {
    id: id(),
    teamId: ref('team_id')
      .notNull()
      .references(() => chapterTeams.id, { onDelete: 'cascade' }),
    memberId: ref('member_id')
      .notNull()
      .references(() => members.id, { onDelete: 'cascade' }),
    position: mysqlEnum('position', ['lead', 'member']).notNull().default('member'),
    displayTitle: varchar('display_title', { length: 120 }).notNull(),
    startsOn: date('starts_on', { mode: 'string' }).notNull(),
    endsOn: date('ends_on', { mode: 'string' }).notNull(),
    ...timestamps(),
  },
  (t) => [
    index('team_assignments_member_ends_idx').on(t.memberId, t.endsOn),
    index('team_assignments_team_idx').on(t.teamId),
  ],
);
