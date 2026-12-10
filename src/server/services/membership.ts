import { and, asc, desc, eq, gte, isNotNull, lt, lte, ne, sql, type SQL } from 'drizzle-orm';
import { alias } from 'drizzle-orm/mysql-core';
import { z } from 'zod';
import type { Db } from '@/db';
import { members, membershipRenewals, users } from '@/db/schema';
import { addDays, daysBetween, todayIn } from '@/lib/format';
import type { Actor } from '@/server/auth/actor';
import { hasPermission, requirePermission } from '@/server/rbac/require';
import { getSetting } from '@/server/settings';
import { audit } from './audit';

/**
 * Membership dates and status (requirements/08, FR-MSHIP-001…007, 010). These values are private:
 * only the member themself and the LT / Super Admin ever see them (FR-MSHIP-004).
 */

export type MembershipStatus = 'active' | 'expiring_soon' | 'expired' | 'on_hold';

export class MembershipError extends Error {
  name = 'MembershipError';
  constructor(
    message: string,
    readonly field?: string,
  ) {
    super(message);
  }
}

/** FR-MSHIP-003: days left in Asia/Kolkata and the derived status. Null when no expiry is set. */
export function membershipState(
  expiresOn: string | null,
  opts: { today: string; expiringSoonDays: number; onHold?: boolean },
): { daysLeft: number; status: MembershipStatus } | null {
  if (!expiresOn) return null;
  const daysLeft = daysBetween(opts.today, expiresOn);
  const status: MembershipStatus = opts.onHold
    ? 'on_hold'
    : daysLeft < 0
      ? 'expired'
      : daysLeft <= opts.expiringSoonDays
        ? 'expiring_soon'
        : 'active';
  return { daysLeft, status };
}

const soonDays = (db: Db, chapterId: number) =>
  getSetting(db, chapterId, 'membership', 'expiringSoonDays') as Promise<number>;

/**
 * Stores the derived status (for filters and the daily job). One UPDATE for the chapter, or one member.
 * Runs on MySQL 8 and MariaDB 10.4.
 */
export async function syncMembershipStatus(db: Db, chapterId: number, memberId?: number, today = todayIn()) {
  const soon = addDays(today, await soonDays(db, chapterId));
  const where = [eq(members.chapterId, chapterId)];
  if (memberId) where.push(eq(members.id, memberId));
  const [res] = await db
    .update(members)
    .set({
      membershipStatus: sql`CASE
        WHEN ${members.status} = 'on_hold' THEN 'on_hold'
        WHEN ${members.expiresOn} IS NULL THEN NULL
        WHEN ${members.expiresOn} < ${today} THEN 'expired'
        WHEN ${members.expiresOn} <= ${soon} THEN 'expiring_soon'
        ELSE 'active' END`,
    })
    .where(and(...where));
  return res.affectedRows;
}

async function memberInChapter(db: Db, chapterId: number, memberId: number) {
  const [m] = await db
    .select({
      id: members.id,
      userId: members.userId,
      status: members.status,
      registeredOn: members.registeredOn,
      expiresOn: members.expiresOn,
    })
    .from(members)
    .where(and(eq(members.chapterId, chapterId), eq(members.id, memberId)));
  if (!m) throw new MembershipError('Member not found.');
  return m;
}

/**
 * One member's membership, for the member themself (if the chapter lets members see their dates) or the
 * LT. Anyone else gets ForbiddenError (FR-MSHIP-006).
 */
export async function getMembership(db: Db, actor: Actor | null, memberId: number, today = todayIn()) {
  const me = await requirePermission(db, actor, 'membership.view.own', { memberId });
  const m = await memberInChapter(db, me.chapterId, memberId);
  const isLt = await hasPermission(db, me, 'membership.manage');
  if (!isLt && !(await getSetting(db, me.chapterId, 'membership', 'membersSeeOwnDates'))) return null;
  return {
    registeredOn: m.registeredOn,
    expiresOn: m.expiresOn,
    state: membershipState(m.expiresOn, {
      today,
      expiringSoonDays: await soonDays(db, me.chapterId),
      onHold: m.status === 'on_hold',
    }),
  };
}

const renewInput = z.object({
  expiresOn: z.iso.date('Choose the new expiry date'),
  note: z
    .string()
    .trim()
    .max(500)
    .optional()
    .transform((v) => v || null),
});

/** FR-MSHIP-007: new expiry + optional note; the previous period goes to the renewal history. */
export async function renewMembership(db: Db, actor: Actor | null, memberId: number, raw: unknown) {
  const me = await requirePermission(db, actor, 'membership.manage');
  const input = renewInput.parse(raw);
  const m = await memberInChapter(db, me.chapterId, memberId);
  if (m.expiresOn && input.expiresOn <= m.expiresOn && !me.isSuperAdmin)
    throw new MembershipError('The new expiry date must be after the current one.', 'expiresOn');

  await db.transaction(async (tx) => {
    await tx.insert(membershipRenewals).values({
      memberId,
      previousExpiresOn: m.expiresOn,
      newExpiresOn: input.expiresOn,
      note: input.note,
      renewedBy: me.userId,
    });
    await tx.update(members).set({ expiresOn: input.expiresOn }).where(eq(members.id, memberId));
  });
  await syncMembershipStatus(db, me.chapterId, memberId);
  await audit(db, {
    chapterId: me.chapterId,
    actorUserId: me.userId,
    action: 'membership.renewed',
    targetType: 'member',
    targetId: memberId,
    before: { expiresOn: m.expiresOn },
    after: { expiresOn: input.expiresOn, note: input.note },
  });
}

/** Renewal history, newest first (LT only). */
export async function renewalHistory(db: Db, actor: Actor | null, memberId: number) {
  const me = await requirePermission(db, actor, 'membership.manage');
  await memberInChapter(db, me.chapterId, memberId);
  const by = alias(users, 'renewed_by_user');
  return db
    .select({
      id: membershipRenewals.id,
      previousExpiresOn: membershipRenewals.previousExpiresOn,
      newExpiresOn: membershipRenewals.newExpiresOn,
      note: membershipRenewals.note,
      renewedAt: membershipRenewals.renewedAt,
      renewedBy: by.name,
    })
    .from(membershipRenewals)
    .leftJoin(by, eq(by.id, membershipRenewals.renewedBy))
    .where(eq(membershipRenewals.memberId, memberId))
    .orderBy(desc(membershipRenewals.renewedAt), desc(membershipRenewals.id));
}

export const MEMBERSHIP_FILTERS = ['30', '60', '90', 'expired', 'all'] as const;
export type MembershipFilter = (typeof MEMBERSHIP_FILTERS)[number];

/** FR-MSHIP-005: members by expiry, soonest first. Members who have left are not listed. */
export async function listMembership(
  db: Db,
  actor: Actor | null,
  filter: MembershipFilter,
  today = todayIn(),
) {
  const me = await requirePermission(db, actor, 'membership.manage');
  const where: SQL[] = [eq(members.chapterId, me.chapterId), ne(members.status, 'deactivated')];
  if (filter === 'expired') where.push(lt(members.expiresOn, today));
  else if (filter !== 'all')
    where.push(gte(members.expiresOn, today), lte(members.expiresOn, addDays(today, Number(filter))));
  const rows = await db
    .select({
      id: members.id,
      name: users.name,
      businessName: members.businessName,
      status: members.status,
      expiresOn: members.expiresOn,
    })
    .from(members)
    .innerJoin(users, eq(users.id, members.userId))
    .where(and(...where))
    .orderBy(sql`${members.expiresOn} IS NULL`, asc(members.expiresOn), asc(users.name));
  const expiringSoonDays = await soonDays(db, me.chapterId);
  return rows.map((r) => ({
    ...r,
    state: membershipState(r.expiresOn, { today, expiringSoonDays, onHold: r.status === 'on_hold' }),
  }));
}

/** Count for the LT dashboard (FR-LT-007): expiring within the "soon" window. */
export async function expiringCount(db: Db, chapterId: number, today = todayIn()) {
  const [row] = await db
    .select({ n: sql<number>`COUNT(*)` })
    .from(members)
    .where(
      and(
        eq(members.chapterId, chapterId),
        ne(members.status, 'deactivated'),
        isNotNull(members.expiresOn),
        gte(members.expiresOn, today),
        lte(members.expiresOn, addDays(today, await soonDays(db, chapterId))),
      ),
    );
  return Number(row?.n ?? 0);
}
