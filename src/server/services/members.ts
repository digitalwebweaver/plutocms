import { randomUUID } from 'node:crypto';
import { and, asc, desc, eq, like, or, sql, type SQL } from 'drizzle-orm';
import { z } from 'zod';
import type { Db } from '@/db';
import { accounts, auditLogs, categories, members, profiles, users } from '@/db/schema';
import { normalizePhone, todayIn } from '@/lib/format';
import type { Actor } from '@/server/auth/actor';
import { requirePermission } from '@/server/rbac/require';
import { setAccountStatus } from './accounts';
import { audit } from './audit';
import { createInvite, sendInvite } from './invites';
import { syncMembershipStatus } from './membership';
import { statusChanged } from './events';

/**
 * Members (requirements/02, FR-MEM-001…011). Every mutating function checks its permission itself
 * and writes an audit row. Members are never hard-deleted (FR-MEM-011).
 */

/** Low-level insert: user (invited) + member + empty draft profile in one transaction (FR-MEM-002). */
export async function insertMember(
  db: Db,
  input: {
    chapterId: number;
    name: string;
    email: string;
    businessName: string;
    city?: string | null;
    categoryId?: number | null;
    mobile?: string | null;
    registeredOn?: string | null;
  },
) {
  const userId = randomUUID();
  let memberId = 0;
  await db.transaction(async (tx) => {
    await tx.insert(users).values({
      id: userId,
      chapterId: input.chapterId,
      name: input.name,
      email: input.email.toLowerCase(),
      mobile: input.mobile ?? null,
      status: 'invited',
    });
    const [res] = await tx.insert(members).values({
      chapterId: input.chapterId,
      userId,
      businessName: input.businessName,
      city: input.city ?? null,
      categoryId: input.categoryId ?? null,
      registeredOn: input.registeredOn ?? null,
    });
    memberId = res.insertId;
    await tx.insert(profiles).values({ memberId, state: 'draft' });
  });
  return { userId, memberId };
}

export class MemberError extends Error {
  constructor(
    message: string,
    readonly field?: string,
  ) {
    super(message);
    this.name = 'MemberError';
  }
}

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => (v ? v : null));

/** Shared by the create form, the edit form and bulk import (2B). */
export const memberInput = z.object({
  name: z.string().trim().min(2, 'Enter the member’s full name').max(120),
  businessName: z.string().trim().min(2, 'Enter the business name').max(160),
  email: z.email('Enter a valid email address').trim().toLowerCase().max(255),
  mobile: z
    .string()
    .trim()
    .optional()
    .transform((v, ctx) => {
      if (!v) return null;
      const e164 = normalizePhone(v);
      if (!e164) ctx.addIssue({ code: 'custom', message: 'Enter a valid mobile number' });
      return e164;
    }),
  categoryId: z.coerce
    .number()
    .int()
    .positive()
    .optional()
    .or(z.literal('').transform(() => undefined))
    .transform((v) => v ?? null),
  city: optionalText(80),
  registeredOn: z
    .union([z.iso.date('Use a valid date'), z.literal('')])
    .optional()
    .transform((v) => (v ? v : null))
    .refine((v) => !v || v <= todayIn(), 'Registration date can’t be in the future'),
});
export type MemberInput = z.infer<typeof memberInput>;

async function assertUnique(
  db: Db,
  chapterId: number,
  email: string,
  mobile: string | null,
  exceptUserId?: string,
) {
  const [byEmail] = await db
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.chapterId, chapterId), eq(users.email, email)));
  if (byEmail && byEmail.id !== exceptUserId)
    throw new MemberError('This email is already a member.', 'email');
  if (mobile) {
    const [byMobile] = await db.select({ id: users.id }).from(users).where(eq(users.mobile, mobile));
    if (byMobile && byMobile.id !== exceptUserId)
      throw new MemberError('This mobile number is already in use.', 'mobile');
  }
}

/** LT creates a member (FR-MEM-001/002); optionally emails the invite straight away. */
export async function createMember(
  db: Db,
  actor: Actor | null,
  raw: unknown,
  opts: { invite?: boolean } = {},
) {
  const me = await requirePermission(db, actor, 'member.create');
  const input = memberInput.parse(raw);
  await assertUnique(db, me.chapterId, input.email, input.mobile);
  const created = await insertMember(db, { chapterId: me.chapterId, ...input });
  await audit(db, {
    chapterId: me.chapterId,
    actorUserId: me.userId,
    action: 'member.created',
    targetType: 'member',
    targetId: created.memberId,
    after: input,
  });
  if (opts.invite) await sendMemberInvite(db, me, created.memberId);
  return created;
}

export type MemberStatusFilter = 'all' | 'active' | 'on_hold' | 'suspended' | 'deactivated' | 'invited';
export type MemberSort = 'name' | 'business' | 'registered' | 'completeness';

/** LT member list (FR-MEM-004): search name/business/category/email, filter by status, sort. */
export async function listMembers(
  db: Db,
  chapterId: number,
  {
    q = '',
    status = 'all',
    sort = 'name',
  }: { q?: string; status?: MemberStatusFilter; sort?: MemberSort } = {},
) {
  const where: SQL[] = [eq(members.chapterId, chapterId)];
  const term = q.trim();
  if (term) {
    const p = `%${term.replace(/[%_\\]/g, (c) => `\\${c}`)}%`;
    where.push(
      or(
        like(users.name, p),
        like(members.businessName, p),
        like(categories.name, p),
        like(users.email, p),
      ) as SQL,
    );
  }
  if (status === 'invited') where.push(eq(users.status, 'invited'));
  else if (status !== 'all') where.push(eq(members.status, status));
  const order = {
    name: [asc(users.name)],
    business: [asc(members.businessName)],
    registered: [desc(members.registeredOn), asc(users.name)],
    completeness: [desc(members.completeness), asc(users.name)],
  }[sort];

  return db
    .select({
      id: members.id,
      userId: users.id,
      name: users.name,
      email: users.email,
      accountStatus: users.status,
      status: members.status,
      businessName: members.businessName,
      category: categories.name,
      city: members.city,
      slug: members.slug,
      registeredOn: members.registeredOn,
      completeness: members.completeness,
      publishedAt: members.publishedAt,
    })
    .from(members)
    .innerJoin(users, eq(users.id, members.userId))
    .leftJoin(categories, eq(categories.id, members.categoryId))
    .where(and(...where))
    .orderBy(...order);
}

/**
 * Where a member is in getting their page going (owner request 2026-12-12): not logged in yet → page not
 * live → under 60% complete → ready. Suspended and deactivated members aren't being onboarded.
 */
export type SetupStage = 'not_joined' | 'unpublished' | 'incomplete' | 'ready';
export const SETUP_MIN_COMPLETE = 60;

export function setupStage(m: {
  status: string;
  accountStatus: string;
  publishedAt: Date | null;
  completeness: number;
}): SetupStage | null {
  if (m.status === 'suspended' || m.status === 'deactivated') return null;
  if (m.accountStatus === 'invited') return 'not_joined';
  if (!m.publishedAt) return 'unpublished';
  return m.completeness < SETUP_MIN_COMPLETE ? 'incomplete' : 'ready';
}

export async function getMember(db: Db, chapterId: number, memberId: number) {
  const [row] = await db
    .select({
      id: members.id,
      userId: users.id,
      name: users.name,
      email: users.email,
      mobile: users.mobile,
      accountStatus: users.status,
      emailBouncedAt: users.emailBouncedAt,
      twoFactorEnabled: users.twoFactorEnabled,
      lastLoginAt: users.lastLoginAt,
      status: members.status,
      businessName: members.businessName,
      categoryId: members.categoryId,
      category: categories.name,
      city: members.city,
      slug: members.slug,
      registeredOn: members.registeredOn,
      expiresOn: members.expiresOn,
      completeness: members.completeness,
      publishedAt: members.publishedAt,
      createdAt: members.createdAt,
    })
    .from(members)
    .innerJoin(users, eq(users.id, members.userId))
    .leftJoin(categories, eq(categories.id, members.categoryId))
    .where(and(eq(members.id, memberId), eq(members.chapterId, chapterId)));
  return row ?? null;
}

async function mustGet(db: Db, me: Actor, memberId: number) {
  const m = await getMember(db, me.chapterId, memberId);
  if (!m) throw new MemberError('Member not found');
  return m;
}

/** Edit a member's core details. Email only while the invite is pending (after that it's the member's login). */
export async function updateMember(db: Db, actor: Actor | null, memberId: number, raw: unknown) {
  const me = await requirePermission(db, actor, 'profile.edit.any');
  const m = await mustGet(db, me, memberId);
  const input = memberInput.parse(raw);
  if (input.email !== m.email && m.accountStatus !== 'invited') {
    throw new MemberError('The member changes their own login email from their Security page.', 'email');
  }
  await assertUnique(db, me.chapterId, input.email, input.mobile, m.userId);
  await db.transaction(async (tx) => {
    await tx
      .update(users)
      .set({
        name: input.name,
        email: input.email,
        mobile: input.mobile,
        // A new address gets a fresh start (FR-NOTIF-009 flag is per address).
        ...(input.email !== m.email ? { emailBouncedAt: null } : {}),
      })
      .where(eq(users.id, m.userId));
    await tx
      .update(members)
      .set({
        businessName: input.businessName,
        categoryId: input.categoryId,
        city: input.city,
        registeredOn: input.registeredOn,
      })
      .where(eq(members.id, m.id));
  });
  const before = {
    name: m.name,
    businessName: m.businessName,
    email: m.email,
    mobile: m.mobile,
    categoryId: m.categoryId,
    city: m.city,
    registeredOn: m.registeredOn,
  };
  await audit(db, {
    chapterId: me.chapterId,
    actorUserId: me.userId,
    action: 'member.updated',
    targetType: 'member',
    targetId: m.id,
    before,
    after: input,
  });
}

export type MemberStatus = 'active' | 'on_hold' | 'suspended' | 'deactivated';

/**
 * One function for every member status change (2A decision): updates the member record, keeps the
 * login account in step (suspend/deactivate log them out everywhere) and writes `member.status.*`.
 * On hold keeps the account (and later the page) active. Reactivating restores everything (FR-MEM-007);
 * someone who never set a password goes back to "invited".
 */
export async function setMemberStatus(
  db: Db,
  actor: Actor | null,
  memberId: number,
  next: MemberStatus,
  reason?: string,
) {
  const me = await requirePermission(db, actor, 'member.status');
  const m = await mustGet(db, me, memberId);
  if (m.userId === me.userId) throw new MemberError('You can’t change the status of your own membership.');
  if (m.status === next) return { changed: false };

  if (next === 'suspended' || next === 'deactivated') {
    if (m.accountStatus !== next) await setAccountStatus(db, me, m.userId, next, { reason });
  } else if (m.accountStatus === 'suspended' || m.accountStatus === 'deactivated') {
    const [cred] = await db
      .select({ id: accounts.id })
      .from(accounts)
      .where(and(eq(accounts.userId, m.userId), eq(accounts.providerId, 'credential')));
    if (cred) await setAccountStatus(db, me, m.userId, 'active', { reason });
    else await db.update(users).set({ status: 'invited' }).where(eq(users.id, m.userId));
  }
  await db.update(members).set({ status: next }).where(eq(members.id, m.id));
  await syncMembershipStatus(db, me.chapterId, m.id); // on hold ↔ active changes the membership status
  await statusChanged(db, m.id, next);
  await audit(db, {
    chapterId: me.chapterId,
    actorUserId: me.userId,
    action: `member.status.${next}`,
    targetType: 'member',
    targetId: m.id,
    before: { status: m.status },
    after: { status: next, reason: reason ?? null },
  });
  return { changed: true };
}

/** (Re)send the invite (FR-AUTH-004). Only while the member hasn't accepted yet. */
export async function sendMemberInvite(db: Db, actor: Actor | null, memberId: number) {
  const me = await requirePermission(db, actor, 'member.create');
  const m = await mustGet(db, me, memberId);
  if (m.accountStatus !== 'invited') throw new MemberError('This member has already set up their account.');
  if (m.status === 'suspended' || m.status === 'deactivated')
    throw new MemberError('Reactivate the member before inviting them.');
  const invite = await sendInvite(db, { userId: m.userId, invitedBy: me.userId });
  await audit(db, {
    chapterId: me.chapterId,
    actorUserId: me.userId,
    action: 'member.invite_sent',
    targetType: 'member',
    targetId: m.id,
  });
  return invite;
}

/**
 * A fresh invite link for the LT to share themselves (WhatsApp, copy): no email is sent. It replaces any
 * earlier link, because links are stored hashed and can't be shown again.
 */
export async function memberInviteLink(db: Db, actor: Actor | null, memberId: number) {
  const me = await requirePermission(db, actor, 'member.create');
  const m = await mustGet(db, me, memberId);
  if (m.accountStatus !== 'invited') throw new MemberError('This member has already set up their account.');
  if (m.status === 'suspended' || m.status === 'deactivated')
    throw new MemberError('Reactivate the member before inviting them.');
  const invite = await createInvite(db, { userId: m.userId, invitedBy: me.userId });
  await audit(db, {
    chapterId: me.chapterId,
    actorUserId: me.userId,
    action: 'member.invite_link',
    targetType: 'member',
    targetId: m.id,
  });
  return { url: invite.url, expiresAt: invite.expiresAt, name: m.name, mobile: m.mobile };
}

/** LT sends a reset link; LT never sees or sets passwords (FR-MEM-009). */
export async function sendMemberPasswordReset(db: Db, actor: Actor | null, memberId: number) {
  const me = await requirePermission(db, actor, 'member.password_reset');
  const m = await mustGet(db, me, memberId);
  if (m.accountStatus !== 'active')
    throw new MemberError('Only active accounts can reset a password. Send the invite instead.');
  // Loaded here, not at the top: the auth module is server-only, and scripts/tests import this service.
  const { getAuth } = await import('@/server/auth/index');
  await getAuth().api.requestPasswordReset({ body: { email: m.email }, headers: new Headers() });
  await audit(db, {
    chapterId: me.chapterId,
    actorUserId: me.userId,
    action: 'member.password_reset_sent',
    targetType: 'member',
    targetId: m.id,
  });
}

/** Activity tab: what this member did and what was done to them (newest first). */
export async function memberActivity(
  db: Db,
  chapterId: number,
  memberId: number,
  userId: string,
  limit = 50,
) {
  return db
    .select({
      id: auditLogs.id,
      action: auditLogs.action,
      createdAt: auditLogs.createdAt,
      actorName: users.name,
      after: auditLogs.after,
    })
    .from(auditLogs)
    .leftJoin(users, eq(users.id, auditLogs.actorUserId))
    .where(
      and(
        eq(auditLogs.chapterId, chapterId),
        or(
          eq(auditLogs.actorUserId, userId),
          and(eq(auditLogs.targetType, 'member'), eq(auditLogs.targetId, String(memberId))),
          and(eq(auditLogs.targetType, 'user'), eq(auditLogs.targetId, userId)),
        ),
      ),
    )
    .orderBy(desc(auditLogs.createdAt), desc(auditLogs.id))
    .limit(limit);
}

/** Counts per status for the list's filter chips. */
export async function memberCounts(db: Db, chapterId: number) {
  const rows = await db
    .select({
      status: members.status,
      invited: sql<number>`SUM(${users.status} = 'invited')`,
      n: sql<number>`COUNT(*)`,
    })
    .from(members)
    .innerJoin(users, eq(users.id, members.userId))
    .where(eq(members.chapterId, chapterId))
    .groupBy(members.status);
  const by = Object.fromEntries(rows.map((r) => [r.status, Number(r.n)]));
  return {
    all: rows.reduce((s, r) => s + Number(r.n), 0),
    active: by.active ?? 0,
    on_hold: by.on_hold ?? 0,
    suspended: by.suspended ?? 0,
    deactivated: by.deactivated ?? 0,
    invited: rows.reduce((s, r) => s + Number(r.invited ?? 0), 0),
  };
}
