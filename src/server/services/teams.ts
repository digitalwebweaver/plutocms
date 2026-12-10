import { and, asc, desc, eq, gte, isNull, lte, ne, sql } from 'drizzle-orm';
import { z } from 'zod';
import type { Db } from '@/db';
import { chapterTeams, members, teamAssignments, users } from '@/db/schema';
import { addDays, todayIn } from '@/lib/format';
import type { Actor } from '@/server/auth/actor';
import { requirePermission } from '@/server/rbac/require';
import { getSetting } from '@/server/settings';
import { audit } from './audit';
import { currentLtBadges, termRange } from './lt-terms';

/**
 * Chapter teams and assignments (requirements/09). Badges only: no permissions (FR-TEAM-011).
 * Current / upcoming / past is worked out from the dates (Asia/Kolkata) in every query, so a term
 * ends on its own (FR-TEAM-007) without a job rewriting rows.
 */

/** Its members are the LT terms (file 14): shown read-only here, managed on /lt/terms. */
export const LT_TEAM = 'Leadership Team';

export class TeamError extends Error {
  name = 'TeamError';
  constructor(
    message: string,
    readonly field?: string,
  ) {
    super(message);
  }
}

export type AssignmentStatus = 'current' | 'upcoming' | 'past';
const statusOf = (a: { startsOn: string; endsOn: string }, today: string): AssignmentStatus =>
  a.startsOn > today ? 'upcoming' : a.endsOn < today ? 'past' : 'current';

/** The term containing `today` and the one after it, in blocks of `months` from January. */
export function termsFor(today: string, months: number) {
  const y = Number(today.slice(0, 4));
  const startMonth = Math.floor((Number(today.slice(5, 7)) - 1) / months) * months;
  const block = (offset: number) => {
    const s = new Date(Date.UTC(y, startMonth + offset * months, 1));
    const e = new Date(Date.UTC(y, startMonth + (offset + 1) * months, 0));
    return { startsOn: s.toISOString().slice(0, 10), endsOn: e.toISOString().slice(0, 10) };
  };
  return { current: block(0), next: block(1) };
}

export async function defaultTerms(db: Db, chapterId: number, today = todayIn()) {
  const months = (await getSetting(db, chapterId, 'teams', 'defaultTermMonths')) as number;
  return termsFor(today, months);
}

const assignmentCols = {
  id: teamAssignments.id,
  teamId: teamAssignments.teamId,
  memberId: teamAssignments.memberId,
  name: users.name,
  businessName: members.businessName,
  position: teamAssignments.position,
  displayTitle: teamAssignments.displayTitle,
  startsOn: teamAssignments.startsOn,
  endsOn: teamAssignments.endsOn,
};

/** Teams in display order, each with its current assignments (lead first). */
export async function listTeams(db: Db, actor: Actor | null, today = todayIn()) {
  const me = await requirePermission(db, actor, 'team.manage');
  const teams = await db
    .select()
    .from(chapterTeams)
    .where(eq(chapterTeams.chapterId, me.chapterId))
    .orderBy(asc(chapterTeams.position), asc(chapterTeams.id));
  const current = await db
    .select(assignmentCols)
    .from(teamAssignments)
    .innerJoin(chapterTeams, eq(chapterTeams.id, teamAssignments.teamId))
    .innerJoin(members, eq(members.id, teamAssignments.memberId))
    .innerJoin(users, eq(users.id, members.userId))
    .where(
      and(
        eq(chapterTeams.chapterId, me.chapterId),
        lte(teamAssignments.startsOn, today),
        gte(teamAssignments.endsOn, today),
      ),
    )
    .orderBy(asc(teamAssignments.position), asc(users.name));
  return teams.map((t) => ({
    ...t,
    isLt: t.name === LT_TEAM,
    current: current.filter((a) => a.teamId === t.id),
  }));
}

async function teamInChapter(db: Db, chapterId: number, teamId: number) {
  const [t] = await db
    .select()
    .from(chapterTeams)
    .where(and(eq(chapterTeams.chapterId, chapterId), eq(chapterTeams.id, teamId)));
  if (!t) throw new TeamError('Team not found.');
  return t;
}

/** One team with every assignment, labelled current / upcoming / past. */
export async function getTeam(db: Db, actor: Actor | null, teamId: number, today = todayIn()) {
  const me = await requirePermission(db, actor, 'team.manage');
  const team = await teamInChapter(db, me.chapterId, teamId);
  const rows = await db
    .select(assignmentCols)
    .from(teamAssignments)
    .innerJoin(members, eq(members.id, teamAssignments.memberId))
    .innerJoin(users, eq(users.id, members.userId))
    .where(eq(teamAssignments.teamId, teamId))
    .orderBy(desc(teamAssignments.startsOn), asc(teamAssignments.position), asc(users.name));
  return { team, assignments: rows.map((r) => ({ ...r, status: statusOf(r, today) })) };
}

const teamName = z.object({ name: z.string().trim().min(2, 'Enter a team name').max(80) });

async function assertNameFree(db: Db, chapterId: number, name: string, exceptId?: number) {
  const [dup] = await db
    .select({ id: chapterTeams.id })
    .from(chapterTeams)
    .where(and(eq(chapterTeams.chapterId, chapterId), eq(chapterTeams.name, name)));
  if (dup && dup.id !== exceptId) throw new TeamError('A team with this name already exists.', 'name');
}

export async function createTeam(db: Db, actor: Actor | null, raw: unknown) {
  const me = await requirePermission(db, actor, 'team.manage');
  const { name } = teamName.parse(raw);
  await assertNameFree(db, me.chapterId, name);
  const [last] = await db
    .select({ max: sql<number>`COALESCE(MAX(${chapterTeams.position}), -1)` })
    .from(chapterTeams)
    .where(eq(chapterTeams.chapterId, me.chapterId));
  const [res] = await db.insert(chapterTeams).values({
    chapterId: me.chapterId,
    name,
    position: Number(last?.max ?? -1) + 1,
    leadTitle: `${name} Lead`,
    memberTitle: `${name} Member`,
  });
  await audit(db, {
    chapterId: me.chapterId,
    actorUserId: me.userId,
    action: 'team.created',
    targetType: 'team',
    targetId: res.insertId,
    after: { name },
  });
  return res.insertId;
}

export async function renameTeam(db: Db, actor: Actor | null, teamId: number, raw: unknown) {
  const me = await requirePermission(db, actor, 'team.manage');
  const { name } = teamName.parse(raw);
  const t = await teamInChapter(db, me.chapterId, teamId);
  if (t.name === LT_TEAM) throw new TeamError('The Leadership Team can’t be renamed.');
  await assertNameFree(db, me.chapterId, name, teamId);
  // Default titles follow the name; titles the LT customised stay.
  await db
    .update(chapterTeams)
    .set({
      name,
      leadTitle: t.leadTitle === `${t.name} Lead` ? `${name} Lead` : t.leadTitle,
      memberTitle: t.memberTitle === `${t.name} Member` ? `${name} Member` : t.memberTitle,
    })
    .where(eq(chapterTeams.id, teamId));
  await audit(db, {
    chapterId: me.chapterId,
    actorUserId: me.userId,
    action: 'team.renamed',
    targetType: 'team',
    targetId: teamId,
    before: { name: t.name },
    after: { name },
  });
}

/** Swap with the neighbour above or below (positions renumbered 0…n first). */
export async function moveTeam(db: Db, actor: Actor | null, teamId: number, dir: 'up' | 'down') {
  const me = await requirePermission(db, actor, 'team.manage');
  const ids = (
    await db
      .select({ id: chapterTeams.id })
      .from(chapterTeams)
      .where(eq(chapterTeams.chapterId, me.chapterId))
      .orderBy(asc(chapterTeams.position), asc(chapterTeams.id))
  ).map((t) => t.id);
  const i = ids.indexOf(teamId);
  const j = dir === 'up' ? i - 1 : i + 1;
  if (i < 0) throw new TeamError('Team not found.');
  if (j < 0 || j >= ids.length) return;
  [ids[i], ids[j]] = [ids[j] as number, ids[i] as number];
  await db.transaction(async (tx) => {
    for (const [position, id] of ids.entries())
      await tx.update(chapterTeams).set({ position }).where(eq(chapterTeams.id, id));
  });
}

/** Archived teams leave lists and the home page; their past assignments stay in members' history. */
export async function setTeamArchived(db: Db, actor: Actor | null, teamId: number, archived: boolean) {
  const me = await requirePermission(db, actor, 'team.manage');
  const t = await teamInChapter(db, me.chapterId, teamId);
  if (t.name === LT_TEAM) throw new TeamError('The Leadership Team can’t be archived.');
  await db
    .update(chapterTeams)
    .set({ archivedAt: archived ? new Date() : null })
    .where(eq(chapterTeams.id, teamId));
  await audit(db, {
    chapterId: me.chapterId,
    actorUserId: me.userId,
    action: archived ? 'team.archived' : 'team.restored',
    targetType: 'team',
    targetId: teamId,
  });
}

const assignmentInput = z
  .object({
    memberId: z.coerce.number().int().positive('Choose a member'),
    position: z.enum(['lead', 'member'], 'Choose lead or member'),
    displayTitle: z.string().trim().max(120).optional(),
    startsOn: z.iso.date('Choose the start date'),
    endsOn: z.iso.date('Choose the end date'),
  })
  .refine((v) => v.endsOn > v.startsOn, {
    message: 'The end date must be after the start',
    path: ['endsOn'],
  });

/** Members who can serve: everyone except suspended and deactivated. */
export async function assignableMembers(db: Db, chapterId: number) {
  return db
    .select({ memberId: members.id, name: users.name, businessName: members.businessName })
    .from(members)
    .innerJoin(users, eq(users.id, members.userId))
    .where(
      and(
        eq(members.chapterId, chapterId),
        ne(members.status, 'suspended'),
        ne(members.status, 'deactivated'),
      ),
    )
    .orderBy(asc(users.name));
}

/** FR-TEAM-002/003: one assignment; a member may be in several teams, but not twice in one team at once. */
export async function addAssignment(db: Db, actor: Actor | null, teamId: number, raw: unknown) {
  const me = await requirePermission(db, actor, 'team.manage');
  const input = assignmentInput.parse(raw);
  const team = await teamInChapter(db, me.chapterId, teamId);
  if (team.name === LT_TEAM) throw new TeamError('Add LT roles on the LT terms page.');
  if (team.archivedAt) throw new TeamError('Restore the team before adding people.');
  const [m] = await db
    .select({ id: members.id, status: members.status })
    .from(members)
    .where(and(eq(members.chapterId, me.chapterId), eq(members.id, input.memberId)));
  if (!m || m.status === 'suspended' || m.status === 'deactivated')
    throw new TeamError('Choose an active member.', 'memberId');
  const [overlap] = await db
    .select({ id: teamAssignments.id })
    .from(teamAssignments)
    .where(
      and(
        eq(teamAssignments.teamId, teamId),
        eq(teamAssignments.memberId, input.memberId),
        lte(teamAssignments.startsOn, input.endsOn),
        gte(teamAssignments.endsOn, input.startsOn),
      ),
    );
  if (overlap) throw new TeamError('This member is already in the team for these dates.', 'memberId');

  const displayTitle =
    input.displayTitle ||
    (input.position === 'lead' ? team.leadTitle : team.memberTitle) ||
    `${team.name} ${input.position === 'lead' ? 'Lead' : 'Member'}`;
  const [res] = await db.insert(teamAssignments).values({ teamId, ...input, displayTitle });
  await audit(db, {
    chapterId: me.chapterId,
    actorUserId: me.userId,
    action: 'team.assigned',
    targetType: 'member',
    targetId: input.memberId,
    after: { teamId, ...input, displayTitle },
  });
  return res.insertId;
}

/** Take someone off a team: an upcoming assignment is deleted, a current one ends yesterday. */
export async function endAssignment(db: Db, actor: Actor | null, assignmentId: number, today = todayIn()) {
  const me = await requirePermission(db, actor, 'team.manage');
  const [a] = await db
    .select({
      id: teamAssignments.id,
      memberId: teamAssignments.memberId,
      startsOn: teamAssignments.startsOn,
      endsOn: teamAssignments.endsOn,
    })
    .from(teamAssignments)
    .innerJoin(chapterTeams, eq(chapterTeams.id, teamAssignments.teamId))
    .where(and(eq(teamAssignments.id, assignmentId), eq(chapterTeams.chapterId, me.chapterId)));
  if (!a) throw new TeamError('Assignment not found.');
  if (a.endsOn < today) throw new TeamError('This assignment has already ended.');
  if (a.startsOn >= today) await db.delete(teamAssignments).where(eq(teamAssignments.id, a.id));
  else
    await db
      .update(teamAssignments)
      .set({ endsOn: addDays(today, -1) })
      .where(eq(teamAssignments.id, a.id));
  await audit(db, {
    chapterId: me.chapterId,
    actorUserId: me.userId,
    action: 'team.unassigned',
    targetType: 'member',
    targetId: a.memberId,
    before: { assignmentId, endsOn: a.endsOn },
  });
}

const termDates = z
  .object({ startsOn: z.iso.date('Choose the start date'), endsOn: z.iso.date('Choose the end date') })
  .refine((v) => v.endsOn > v.startsOn, {
    message: 'The end date must be after the start',
    path: ['endsOn'],
  });

/**
 * FR-TEAM-008: copy every current assignment (active teams) to a new term. Originals are untouched;
 * running it twice for the same start date copies nothing new.
 */
export async function rollOver(db: Db, actor: Actor | null, raw: unknown, today = todayIn()) {
  const me = await requirePermission(db, actor, 'team.manage');
  const term = termDates.parse(raw);
  if (term.startsOn <= today) throw new TeamError('The new term must start after today.', 'startsOn');
  const current = await db
    .select({
      teamId: teamAssignments.teamId,
      memberId: teamAssignments.memberId,
      position: teamAssignments.position,
      displayTitle: teamAssignments.displayTitle,
    })
    .from(teamAssignments)
    .innerJoin(chapterTeams, eq(chapterTeams.id, teamAssignments.teamId))
    .innerJoin(members, eq(members.id, teamAssignments.memberId))
    .where(
      and(
        eq(chapterTeams.chapterId, me.chapterId),
        isNull(chapterTeams.archivedAt),
        ne(members.status, 'deactivated'),
        ne(members.status, 'suspended'),
        lte(teamAssignments.startsOn, today),
        gte(teamAssignments.endsOn, today),
      ),
    );
  const existing = await db
    .select({ teamId: teamAssignments.teamId, memberId: teamAssignments.memberId })
    .from(teamAssignments)
    .innerJoin(chapterTeams, eq(chapterTeams.id, teamAssignments.teamId))
    .where(
      and(
        eq(chapterTeams.chapterId, me.chapterId),
        lte(teamAssignments.startsOn, term.endsOn),
        gte(teamAssignments.endsOn, term.startsOn),
      ),
    );
  const taken = new Set(existing.map((e) => `${e.teamId}:${e.memberId}`));
  const copies = current
    .filter((c) => !taken.has(`${c.teamId}:${c.memberId}`))
    .map((c) => ({ ...c, ...term }));
  if (copies.length) await db.insert(teamAssignments).values(copies);
  await audit(db, {
    chapterId: me.chapterId,
    actorUserId: me.userId,
    action: 'team.rolled_over',
    after: { ...term, copied: copies.length, skipped: current.length - copies.length },
  });
  return { copied: copies.length, skipped: current.length - copies.length };
}

/** A member's team history, newest first (Teams tab; Chapter service section in 3B). */
export async function memberAssignments(db: Db, memberId: number, today = todayIn()) {
  const rows = await db
    .select({
      id: teamAssignments.id,
      team: chapterTeams.name,
      position: teamAssignments.position,
      displayTitle: teamAssignments.displayTitle,
      startsOn: teamAssignments.startsOn,
      endsOn: teamAssignments.endsOn,
    })
    .from(teamAssignments)
    .innerJoin(chapterTeams, eq(chapterTeams.id, teamAssignments.teamId))
    .where(eq(teamAssignments.memberId, memberId))
    .orderBy(desc(teamAssignments.startsOn));
  return rows.map((r) => ({ ...r, status: statusOf(r, today) }));
}

/**
 * Current badges, one model for LT roles (from lt_terms) and team roles (FR-TEAM-004, business rule):
 * "Visitor Host Lead · Jan–Jun 2027". Leads and LT roles use the lead style.
 */
export async function memberBadges(db: Db, member: { id: number; userId: string }, today = todayIn()) {
  const teams = (await memberAssignments(db, member.id, today))
    .filter((a) => a.status === 'current')
    .map((a) => ({
      label: `${a.displayTitle} · ${termRange(a.startsOn, a.endsOn)}`,
      lead: a.position === 'lead',
    }));
  return [...(await currentLtBadges(db, member.userId, today)), ...teams];
}
