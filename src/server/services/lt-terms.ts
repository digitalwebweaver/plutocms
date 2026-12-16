import { and, asc, desc, eq, gte, lte, ne } from 'drizzle-orm';
import { z } from 'zod';
import type { Db } from '@/db';
import { ltRoles, ltTerms, members, users, type LtRole } from '@/db/schema';
import { addDays, formatDate, termRange, todayIn } from '@/lib/format';
import type { Actor } from '@/server/auth/actor';
import { requirePermission } from '@/server/rbac/require';
import { audit } from './audit';

/** LT terms (FR-LT-009, ROLE-001/002/004): who holds which LT role, and when. */

export const ROLE_TITLE: Record<LtRole, string> = {
  president: 'President',
  vice_president: 'Vice President',
  secretary: 'Secretary',
  treasurer: 'Treasurer',
};

const date = z.iso.date('Use a valid date');

export const termInput = z
  .object({
    userId: z.string().uuid('Choose a member'),
    role: z.enum(ltRoles, { message: 'Choose a role' }),
    startsOn: date,
    endsOn: date,
  })
  .refine((t) => t.endsOn > t.startsOn, {
    message: 'The end date must be after the start date',
    path: ['endsOn'],
  });

export type TermInput = z.infer<typeof termInput>;

export class TermError extends Error {
  constructor(
    message: string,
    readonly field?: keyof TermInput,
  ) {
    super(message);
    this.name = 'TermError';
  }
}

export type TermStatus = 'current' | 'upcoming' | 'ended';

export async function listTerms(db: Db, chapterId: number, today = todayIn()) {
  const rows = await db
    .select({
      id: ltTerms.id,
      role: ltTerms.role,
      startsOn: ltTerms.startsOn,
      endsOn: ltTerms.endsOn,
      userId: users.id,
      name: users.name,
      businessName: members.businessName,
    })
    .from(ltTerms)
    .innerJoin(users, eq(users.id, ltTerms.userId))
    .leftJoin(members, eq(members.userId, users.id))
    .where(eq(ltTerms.chapterId, chapterId))
    .orderBy(desc(ltTerms.endsOn), asc(ltTerms.role));
  return rows.map((r) => ({
    ...r,
    status: (r.startsOn > today ? 'upcoming' : r.endsOn < today ? 'ended' : 'current') as TermStatus,
  }));
}

/** Active members who can be given an LT role. */
export async function eligibleMembers(db: Db, chapterId: number) {
  return db
    .select({ userId: users.id, name: users.name, businessName: members.businessName })
    .from(members)
    .innerJoin(users, eq(users.id, members.userId))
    .where(and(eq(members.chapterId, chapterId), eq(users.status, 'active'), eq(members.status, 'active')))
    .orderBy(asc(users.name));
}

/** Create a term. Only President and Super Admin (ROLE-004); one holder per role at a time. */
export async function createTerm(db: Db, actor: Actor | null, raw: unknown) {
  const me = await requirePermission(db, actor, 'lt_term.manage');
  const input = termInput.parse(raw);

  const [member] = await db
    .select({ id: members.id })
    .from(members)
    .innerJoin(users, eq(users.id, members.userId))
    .where(and(eq(users.id, input.userId), eq(users.chapterId, me.chapterId), eq(users.status, 'active')));
  if (!member) throw new TermError('Choose an active member of this chapter', 'userId');

  // Overlap: another term for the same role whose dates intersect [startsOn, endsOn].
  const [clash] = await db
    .select({ name: users.name, startsOn: ltTerms.startsOn, endsOn: ltTerms.endsOn })
    .from(ltTerms)
    .innerJoin(users, eq(users.id, ltTerms.userId))
    .where(
      and(
        eq(ltTerms.chapterId, me.chapterId),
        eq(ltTerms.role, input.role),
        lte(ltTerms.startsOn, input.endsOn),
        gte(ltTerms.endsOn, input.startsOn),
      ),
    );
  if (clash) {
    throw new TermError(
      `${clash.name} is ${ROLE_TITLE[input.role]} from ${formatDate(clash.startsOn)} to ${formatDate(clash.endsOn)}. End that term first or pick other dates.`,
      'startsOn',
    );
  }

  const [res] = await db.insert(ltTerms).values({ chapterId: me.chapterId, createdBy: me.userId, ...input });
  await audit(db, {
    chapterId: me.chapterId,
    actorUserId: me.userId,
    action: 'lt_term.created',
    targetType: 'user',
    targetId: input.userId,
    after: { termId: res.insertId, ...input },
  });
  return { id: res.insertId };
}

/**
 * End a term now: LT access stops from today (ends_on = yesterday, ROLE-002). A term that hasn't
 * started yet is cancelled instead.
 */
export async function endTerm(db: Db, actor: Actor | null, termId: number, today = todayIn()) {
  const me = await requirePermission(db, actor, 'lt_term.manage');
  const [term] = await db
    .select()
    .from(ltTerms)
    .where(and(eq(ltTerms.id, termId), eq(ltTerms.chapterId, me.chapterId)));
  if (!term) throw new TermError('Term not found');
  if (term.endsOn < today) throw new TermError('This term has already ended');
  const yesterday = addDays(today, -1);
  const log = (action: string, after: unknown) =>
    audit(db, {
      chapterId: me.chapterId,
      actorUserId: me.userId,
      action,
      targetType: 'user',
      targetId: term.userId,
      before: term,
      after,
    });
  if (term.startsOn > yesterday) {
    await db.delete(ltTerms).where(eq(ltTerms.id, termId));
    await log('lt_term.cancelled', null);
    return { cancelled: true };
  }
  await db
    .update(ltTerms)
    .set({ endsOn: yesterday })
    .where(and(eq(ltTerms.id, termId), ne(ltTerms.endsOn, yesterday)));
  await log('lt_term.ended', { ...term, endsOn: yesterday });
  return { cancelled: false };
}

/** Badge data for a member's current LT roles (FR-TEAM-004 uses the same badge model later). */
export async function currentLtBadges(db: Db, userId: string, today = todayIn()) {
  const terms = await db
    .select({ role: ltTerms.role, startsOn: ltTerms.startsOn, endsOn: ltTerms.endsOn })
    .from(ltTerms)
    .where(and(eq(ltTerms.userId, userId), lte(ltTerms.startsOn, today), gte(ltTerms.endsOn, today)));
  return terms.map((t) => ({
    label: ROLE_TITLE[t.role], // no term dates on public badges (owner, 2026-12-16)
    lead: true,
  }));
}

export { termRange };
