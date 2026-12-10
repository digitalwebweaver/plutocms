/** 1C acceptance: LT terms service with permissions, overlap rules and immediate effect on access. */
import { and, eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import { createDb } from '../../src/db';
import { ltTerms, settings, users } from '../../src/db/schema';
import { seedTest } from '../../src/db/seed';
import { addDays, todayIn } from '../../src/lib/format';
import { canEnter, getActor, roleHome, type Actor } from '../../src/server/auth/actor';
import { assertNotSelf, ForbiddenError, hasPermission } from '../../src/server/rbac/require';
import { invalidateSettings } from '../../src/server/settings';
import { createTerm, endTerm, listTerms, termRange, TermError } from '../../src/server/services/lt-terms';
import { fixtureUsers } from '../fixtures/users';

const db = createDb(inject('dbUrl'));
const today = todayIn();
let chapterId = 0;

const userId = async (email: string) => {
  const [u] = await db
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.chapterId, chapterId), eq(users.email, email)));
  if (!u) throw new Error(email);
  return u.id;
};
const actorFor = async (email: string) => (await getActor(db, await userId(email))) as Actor;

beforeAll(async () => {
  ({ chapterId } = await seedTest(
    db,
    {
      chapterDomain: 'terms.lvbpluto.local',
      superAdminEmail: 'owner-terms@test.local',
      authSecret: process.env.BETTER_AUTH_SECRET,
    },
    fixtureUsers,
  ));
});
afterAll(() => db.$client.end());

describe('createTerm (FR-LT-009, ROLE-004)', () => {
  it('Secretary → 403; President → created', async () => {
    const input = {
      userId: await userId('member.draft@test.local'),
      role: 'treasurer',
      startsOn: addDays(today, 200),
      endsOn: addDays(today, 380),
    };
    await expect(createTerm(db, await actorFor('secretary@test.local'), input)).rejects.toBeInstanceOf(
      ForbiddenError,
    );
    await expect(createTerm(db, null, input)).rejects.toBeInstanceOf(ForbiddenError);
    const created = await createTerm(db, await actorFor('president@test.local'), input);
    expect(created.id).toBeTypeOf('number');
  });

  it('Super Admin can create terms too', async () => {
    const res = await createTerm(db, await actorFor('admin@test.local'), {
      userId: await userId('member.draft@test.local'),
      role: 'secretary',
      startsOn: addDays(today, 200),
      endsOn: addDays(today, 380),
    });
    expect(res.id).toBeTypeOf('number');
  });

  it('rejects a second holder of the same role for overlapping dates', async () => {
    await expect(
      createTerm(db, await actorFor('president@test.local'), {
        userId: await userId('member.published@test.local'),
        role: 'vice_president',
        startsOn: today,
        endsOn: addDays(today, 30),
      }),
    ).rejects.toThrow(/is Vice President from/);
  });

  it('allows one person to hold two roles (Q9: Secretary + Treasurer)', async () => {
    const president = await actorFor('president@test.local');
    const id = await userId('member.published@test.local');
    await createTerm(db, president, {
      userId: id,
      role: 'treasurer',
      startsOn: addDays(today, 400),
      endsOn: addDays(today, 500),
    });
    await createTerm(db, president, {
      userId: id,
      role: 'secretary',
      startsOn: addDays(today, 400),
      endsOn: addDays(today, 500),
    });
    const both = await getActor(db, id, addDays(today, 450));
    expect(both?.ltRoles.sort()).toEqual(['secretary', 'treasurer']);
  });

  it('validates dates and the member', async () => {
    const president = await actorFor('president@test.local');
    await expect(
      createTerm(db, president, {
        userId: await userId('member.draft@test.local'),
        role: 'president',
        startsOn: addDays(today, 900),
        endsOn: addDays(today, 800),
      }),
    ).rejects.toThrow(/end date must be after/);
    await expect(
      createTerm(db, president, {
        userId: await userId('member.suspended@test.local'),
        role: 'president',
        startsOn: addDays(today, 900),
        endsOn: addDays(today, 950),
      }),
    ).rejects.toBeInstanceOf(TermError);
  });
});

describe('endTerm (ROLE-002)', () => {
  it('ending the President’s term removes /lt access on the next request; /app still works', async () => {
    const admin = await actorFor('admin@test.local');
    const presidentId = await userId('president@test.local');
    const [term] = await db
      .select({ id: ltTerms.id })
      .from(ltTerms)
      .where(and(eq(ltTerms.userId, presidentId), eq(ltTerms.role, 'president')));
    await endTerm(db, admin, term?.id ?? 0, today);
    const after = await getActor(db, presidentId, today);
    expect(after?.ltRoles).toEqual([]);
    expect(after && canEnter(after, 'lt')).toBe(false);
    expect(after && canEnter(after, 'app')).toBe(true);
    expect(after && roleHome(after)).toBe('/app');
  });

  it('cancels a term that has not started yet', async () => {
    const admin = await actorFor('admin@test.local');
    const { id } = await createTerm(db, admin, {
      userId: await userId('treasurer@test.local'),
      role: 'president',
      startsOn: addDays(today, 30),
      endsOn: addDays(today, 60),
    });
    expect(await endTerm(db, admin, id, today)).toEqual({ cancelled: true });
    expect((await listTerms(db, chapterId, today)).some((t) => t.id === id)).toBe(false);
  });
});

describe('chapter_home.edit reads the setting (FR-SET-009)', () => {
  it('VP loses it when the setting is "President only"', async () => {
    const vp = await actorFor('vp@test.local');
    expect(await hasPermission(db, vp, 'chapter_home.edit')).toBe(true);
    await db
      .update(settings)
      .set({ value: ['president'] })
      .where(and(eq(settings.chapterId, chapterId), eq(settings.key, 'editorRoles')));
    await invalidateSettings(chapterId);
    expect(await hasPermission(db, vp, 'chapter_home.edit')).toBe(false);
  });
});

describe('helpers', () => {
  it('blocks self-approval (ROLE-008)', async () => {
    const secretary = await actorFor('secretary@test.local');
    expect(() => assertNotSelf(secretary, secretary.userId)).toThrow(ForbiddenError);
    expect(() => assertNotSelf(secretary, 'someone-else')).not.toThrow();
  });

  it('formats term ranges for badges', () => {
    expect(termRange('2027-01-01', '2027-06-30')).toBe('Jan–Jun 2027');
    expect(termRange('2026-07-01', '2027-06-30')).toBe('Jul 2026–Jun 2027');
  });
});
