/** 5A acceptance: chapter home blocks (FR-CHAP-001, 002) and live people (FR-CHAP-007, FR-TEAM-006). */
import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import { createDb } from '../../src/db';
import { ltTerms, members, users } from '../../src/db/schema';
import { seedBase } from '../../src/db/seed';
import { addDays, todayIn } from '../../src/lib/format';
import { getActor, type Actor } from '../../src/server/auth/actor';
import { ForbiddenError } from '../../src/server/rbac/require';
import { setSetting } from '../../src/server/settings';
import { chapterPeople, homeBlocks, publicRoster, saveBlock } from '../../src/server/services/chapter-home';
import { acceptInvite, createInvite } from '../../src/server/services/invites';
import { insertMember } from '../../src/server/services/members';
import { addAssignment, createTeam } from '../../src/server/services/teams';

const db = createDb(inject('dbUrl'));
let chapterId = 0;
let admin: Actor;
let secretary: Actor;
let president: Actor;

async function person(role?: 'secretary' | 'president', published = false) {
  const { userId, memberId } = await insertMember(db, {
    chapterId,
    name: `H ${randomUUID().slice(0, 5)}`,
    email: `home-${randomUUID()}@test.local`,
    businessName: 'H Co',
  });
  const { token } = await createInvite(db, { userId });
  await acceptInvite(db, token, 'mango river cycle tea');
  if (role) {
    await db
      .insert(ltTerms)
      .values({ chapterId, userId, role, startsOn: addDays(todayIn(), -1), endsOn: addDays(todayIn(), 30) });
    await db.update(users).set({ twoFactorEnabled: true }).where(eq(users.id, userId));
  }
  if (published) await db.update(members).set({ publishedAt: new Date() }).where(eq(members.id, memberId));
  return { memberId, actor: (await getActor(db, userId)) as Actor };
}

beforeAll(async () => {
  ({ chapterId } = await seedBase(db, {
    chapterDomain: 'home.lvbpluto.local',
    superAdminEmail: 'owner-home@test.local',
  }));
  const [sa] = await db.select({ id: users.id }).from(users).where(eq(users.email, 'owner-home@test.local'));
  await db
    .update(users)
    .set({ twoFactorEnabled: true, status: 'active' })
    .where(eq(users.id, sa?.id ?? ''));
  admin = (await getActor(db, sa?.id ?? '')) as Actor;
  secretary = (await person('secretary')).actor;
  president = (await person('president')).actor;
});
afterAll(async () => {
  await setSetting(db, admin, 'chapter_home', 'editorRoles', [
    'president',
    'vice_president',
    'secretary',
    'treasurer',
  ]);
});

describe('home blocks', () => {
  it('saves over the template defaults', async () => {
    const before = await homeBlocks(db, chapterId);
    await saveBlock(db, secretary, 'visit', { heading: 'Come see us', lead: before.visit?.lead });
    const after = await homeBlocks(db, chapterId);
    expect(after.visit?.heading).toBe('Come see us');
    expect(after.hero).toEqual(before.hero); // untouched blocks keep their defaults
  });

  it('validates length, links and unknown blocks', async () => {
    await expect(
      saveBlock(db, secretary, 'visit', { heading: 'x'.repeat(121), lead: '' }),
    ).rejects.toBeInstanceOf(z.ZodError);
    await expect(saveBlock(db, secretary, 'nope', {})).rejects.toThrow('Unknown block');
  });

  it('only the LT roles in settings (and the Super Admin) may edit', async () => {
    const member = (await person()).actor;
    await expect(saveBlock(db, member, 'visit', { heading: 'Hi', lead: '' })).rejects.toBeInstanceOf(
      ForbiddenError,
    );
    await setSetting(db, admin, 'chapter_home', 'editorRoles', ['president']);
    await expect(saveBlock(db, secretary, 'visit', { heading: 'Hi', lead: '' })).rejects.toBeInstanceOf(
      ForbiddenError,
    );
    await saveBlock(db, president, 'visit', { heading: 'Hi', lead: '' });
    await saveBlock(db, admin, 'visit', { heading: 'Hi again', lead: '' });
    expect((await homeBlocks(db, chapterId)).visit?.heading).toBe('Hi again');
  });
});

describe('live people', () => {
  it('lists only published members, in the roster and in teams', async () => {
    const shown = await person(undefined, true);
    const hidden = await person();
    const teamId = await createTeam(db, admin, { name: 'Visitor Hosts' });
    const dates = { startsOn: addDays(todayIn(), -1), endsOn: addDays(todayIn(), 60) };
    await addAssignment(db, admin, teamId, { memberId: shown.memberId, position: 'lead', ...dates });
    await addAssignment(db, admin, teamId, { memberId: hidden.memberId, position: 'member', ...dates });
    const roster = await publicRoster(db, chapterId);
    expect(roster.map((m) => m.id)).toContain(shown.memberId);
    expect(roster.map((m) => m.id)).not.toContain(hidden.memberId);
    const { teams, leadership } = await chapterPeople(db, chapterId, roster);
    const hosts = teams.find((t) => t.name === 'Visitor Hosts');
    expect(hosts?.people.map((p) => [p.member.id, p.lead])).toEqual([[shown.memberId, true]]);
    expect(leadership.map((l) => l.role)).toEqual(
      expect.arrayContaining([expect.stringMatching(/President/)]),
    );
  });
});
