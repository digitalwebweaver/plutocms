/** 2D acceptance: chapter teams and assignments (FR-TEAM-001…003, 007, 008, 011). */
import { randomUUID } from 'node:crypto';
import { and, eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import { createDb } from '../../src/db';
import { chapterTeams, ltTerms, teamAssignments, users } from '../../src/db/schema';
import { seedBase } from '../../src/db/seed';
import { addDays, todayIn } from '../../src/lib/format';
import { getActor, type Actor } from '../../src/server/auth/actor';
import { can } from '../../src/server/rbac/permissions';
import { ForbiddenError } from '../../src/server/rbac/require';
import { acceptInvite, createInvite } from '../../src/server/services/invites';
import { insertMember } from '../../src/server/services/members';
import {
  addAssignment,
  createTeam,
  endAssignment,
  getTeam,
  listTeams,
  LT_TEAM,
  memberBadges,
  moveTeam,
  renameTeam,
  rollOver,
  setTeamArchived,
  TeamError,
} from '../../src/server/services/teams';

const db = createDb(inject('dbUrl'));
let chapterId = 0;
let lt: Actor;
const JAN = { startsOn: '2027-01-01', endsOn: '2027-06-30' };
const JUL = { startsOn: '2027-07-01', endsOn: '2027-12-31' };

async function person(isLt = false) {
  const { userId, memberId } = await insertMember(db, {
    chapterId,
    name: `T ${randomUUID().slice(0, 5)}`,
    email: `team-${randomUUID()}@test.local`,
    businessName: 'T Co',
  });
  const { token } = await createInvite(db, { userId });
  await acceptInvite(db, token, 'mango river cycle tea');
  if (isLt) {
    await db.insert(ltTerms).values({
      chapterId,
      userId,
      role: 'secretary',
      startsOn: addDays(todayIn(), -1),
      endsOn: addDays(todayIn(), 30),
    });
    await db.update(users).set({ twoFactorEnabled: true }).where(eq(users.id, userId));
  }
  return { userId, memberId, actor: (await getActor(db, userId)) as Actor };
}

const teamId = async (name: string) =>
  (
    await db
      .select({ id: chapterTeams.id })
      .from(chapterTeams)
      .where(and(eq(chapterTeams.chapterId, chapterId), eq(chapterTeams.name, name)))
  )[0]?.id ?? 0;

beforeAll(async () => {
  ({ chapterId } = await seedBase(db, {
    chapterDomain: 'teams.lvbpluto.local',
    superAdminEmail: 'owner-teams@test.local',
  }));
  lt = (await person(true)).actor;
});
afterAll(() => db.$client.end());

describe('teams (FR-TEAM-001…003)', () => {
  it('default teams are seeded in order', async () => {
    const names = (await listTeams(db, lt)).map((t) => t.name);
    expect(names.slice(0, 8)).toEqual([
      LT_TEAM,
      'Visitor Host',
      'Social Media',
      'Chapter Growth',
      'Mentor',
      'Education',
      'Events',
      'Attendance and Roster',
    ]);
  });

  it('Visitor Host Jan–Jun 2027: 1 lead + 4 members; badges; one member in two teams', async () => {
    const vh = await teamId('Visitor Host');
    const sm = await teamId('Social Media');
    const people = [];
    for (let i = 0; i < 5; i++) people.push(await person());
    await addAssignment(db, lt, vh, { memberId: people[0]?.memberId, position: 'lead', ...JAN });
    for (const p of people.slice(1))
      await addAssignment(db, lt, vh, { memberId: p.memberId, position: 'member', ...JAN });
    await addAssignment(db, lt, sm, { memberId: people[0]?.memberId, position: 'member', ...JAN });

    const team = (await listTeams(db, lt, '2027-02-01')).find((t) => t.id === vh);
    expect(team?.current.map((a) => a.position)).toEqual(['lead', 'member', 'member', 'member', 'member']);
    expect(team?.current[0]?.displayTitle).toBe('Visitor Host Lead');

    const badges = await memberBadges(
      db,
      { id: people[0]?.memberId ?? 0, userId: people[0]?.userId ?? '' },
      '2027-02-01',
    );
    expect(badges).toEqual([
      { label: 'Visitor Host Lead · Jan–Jun 2027', lead: true },
      { label: 'Social Media Member · Jan–Jun 2027', lead: false },
    ]);
  });

  it('rules: overlap in one team, end after start, archived team, LT team', async () => {
    const vh = await teamId('Visitor Host');
    const p = await person();
    await addAssignment(db, lt, vh, { memberId: p.memberId, position: 'member', ...JUL });
    await expect(
      addAssignment(db, lt, vh, {
        memberId: p.memberId,
        position: 'lead',
        startsOn: '2027-12-01',
        endsOn: '2028-01-31',
      }),
    ).rejects.toThrow('This member is already in the team for these dates.');
    await expect(
      addAssignment(db, lt, vh, {
        memberId: p.memberId,
        position: 'member',
        startsOn: '2028-02-01',
        endsOn: '2028-01-01',
      }),
    ).rejects.toThrow('The end date must be after the start');
    await expect(
      addAssignment(db, lt, await teamId(LT_TEAM), { memberId: p.memberId, position: 'member', ...JUL }),
    ).rejects.toThrow(TeamError);
    await expect(renameTeam(db, lt, await teamId(LT_TEAM), { name: 'Bosses' })).rejects.toThrow(TeamError);

    const id = await createTeam(db, lt, { name: `Hospitality ${randomUUID().slice(0, 4)}` });
    await setTeamArchived(db, lt, id, true);
    await expect(
      addAssignment(db, lt, id, { memberId: p.memberId, position: 'member', ...JUL }),
    ).rejects.toThrow('Restore the team before adding people.');
  });
});

describe('terms (FR-TEAM-007, 008)', () => {
  it('roll over copies current assignments to the new term; originals unchanged; second run copies none', async () => {
    const id = await createTeam(db, lt, { name: `Events Crew ${randomUUID().slice(0, 4)}` });
    const a = await person();
    const b = await person();
    await addAssignment(db, lt, id, {
      memberId: a.memberId,
      position: 'lead',
      displayTitle: 'Events Captain',
      ...JAN,
    });
    await addAssignment(db, lt, id, { memberId: b.memberId, position: 'member', ...JAN });

    const first = await rollOver(db, lt, JUL, '2027-03-01');
    expect(first.copied).toBeGreaterThanOrEqual(2);
    const rows = await db.select().from(teamAssignments).where(eq(teamAssignments.teamId, id));
    expect(rows.map((r) => [r.memberId, r.position, r.displayTitle, r.startsOn, r.endsOn]).sort()).toEqual(
      [
        [a.memberId, 'lead', 'Events Captain', JAN.startsOn, JAN.endsOn],
        [a.memberId, 'lead', 'Events Captain', JUL.startsOn, JUL.endsOn],
        [b.memberId, 'member', rows[1]?.displayTitle, JAN.startsOn, JAN.endsOn],
        [b.memberId, 'member', rows[1]?.displayTitle, JUL.startsOn, JUL.endsOn],
      ].sort(),
    );
    expect((await rollOver(db, lt, JUL, '2027-03-01')).copied).toBe(0);
    await expect(rollOver(db, lt, JAN, '2027-03-01')).rejects.toThrow('The new term must start after today.');
  });

  it('after ends_on the assignment is past and not current', async () => {
    const id = await createTeam(db, lt, { name: `Mentors ${randomUUID().slice(0, 4)}` });
    const p = await person();
    await addAssignment(db, lt, id, { memberId: p.memberId, position: 'member', ...JAN });
    expect((await listTeams(db, lt, '2027-06-30')).find((t) => t.id === id)?.current).toHaveLength(1);
    expect((await listTeams(db, lt, '2027-07-01')).find((t) => t.id === id)?.current).toHaveLength(0);
    expect((await getTeam(db, lt, id, '2027-07-01')).assignments[0]?.status).toBe('past');
    expect(await memberBadges(db, { id: p.memberId, userId: p.userId }, '2027-07-01')).toEqual([]);
  });

  it('remove: current ends yesterday, upcoming is deleted', async () => {
    const id = await createTeam(db, lt, { name: `Growth ${randomUUID().slice(0, 4)}` });
    const p = await person();
    const now = await addAssignment(db, lt, id, { memberId: p.memberId, position: 'member', ...JAN });
    const later = await addAssignment(db, lt, id, { memberId: p.memberId, position: 'member', ...JUL });
    await endAssignment(db, lt, now, '2027-03-10');
    await endAssignment(db, lt, later, '2027-03-10');
    const rows = await db.select().from(teamAssignments).where(eq(teamAssignments.teamId, id));
    expect(rows.map((r) => [r.id, r.endsOn])).toEqual([[now, '2027-03-09']]);
  });

  it('reorder swaps neighbours', async () => {
    const before = (await listTeams(db, lt)).map((t) => t.id);
    await moveTeam(db, lt, before[2] ?? 0, 'up');
    const after = (await listTeams(db, lt)).map((t) => t.id);
    expect(after.slice(0, 3)).toEqual([before[0], before[2], before[1]]);
  });
});

describe('no permissions from teams (FR-TEAM-011)', () => {
  it('a Visitor Host member can’t manage teams or visitor enquiries', async () => {
    const p = await person();
    await addAssignment(db, lt, await teamId('Visitor Host'), {
      memberId: p.memberId,
      position: 'lead',
      startsOn: addDays(todayIn(), -1),
      endsOn: addDays(todayIn(), 60),
    });
    const actor = (await getActor(db, p.userId)) as Actor;
    expect(can(actor, 'enquiry.visitor.manage')).toBe(false);
    await expect(listTeams(db, actor)).rejects.toThrow(ForbiddenError);
  });
});
