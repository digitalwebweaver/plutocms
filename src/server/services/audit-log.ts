import { and, desc, eq, gte, inArray, isNull, like, lt, or, sql, type SQL } from 'drizzle-orm';
import { alias } from 'drizzle-orm/mysql-core';
import { z } from 'zod';
import type { Db } from '@/db';
import { auditLogs, members, notificationLog, users } from '@/db/schema';
import { addDays, formatDateTime, todayIn } from '@/lib/format';
import type { Actor } from '@/server/auth/actor';
import { requirePermission } from '@/server/rbac/require';
import { getSetting } from '@/server/settings';
import { audit } from './audit';

/**
 * Audit log viewer (FR-LT-010), member "my activity", and the live LT dashboard lists (FR-LT-007,
 * FR-NOTIF-009). Diffs are computed at read time from the stored before/after JSON.
 */

/* ── Diff ───────────────────────────────────────────────────────────────────────────────── */

export type Change = { field: string; before: string; after: string };

const show = (v: unknown) =>
  v === undefined || v === null || v === '' ? '—' : typeof v === 'object' ? JSON.stringify(v) : String(v);

/** Changed top-level fields (nested values compared as JSON). A plain value is shown as `value`. */
export function diff(before: unknown, after: unknown): Change[] {
  const obj = (v: unknown) =>
    v && typeof v === 'object' && !Array.isArray(v)
      ? (v as Record<string, unknown>)
      : v == null
        ? {}
        : { value: v };
  const b = obj(before);
  const a = obj(after);
  return [...new Set([...Object.keys(b), ...Object.keys(a)])]
    .filter((k) => JSON.stringify(b[k] ?? null) !== JSON.stringify(a[k] ?? null))
    .map((field) => ({ field, before: show(b[field]), after: show(a[field]) }));
}

/* ── Labels ─────────────────────────────────────────────────────────────────────────────── */

const LABELS: Record<string, string> = {
  'auth.login': 'Logged in',
  'auth.consent_given': 'Agreed to the privacy notice',
  'member.data_exported': 'Downloaded their data',
  'member.deletion_requested': 'Asked for their data to be deleted',
  'member.anonymised': 'Deleted member data (anonymised)',
  'auth.login_failed': 'Failed login',
  'auth.activated_by_code': 'Joined by email code',
  'auth.logout': 'Logged out',
  'auth.password_changed': 'Changed password',
  'auth.password_reset': 'Reset password',
  'auth.email_change_requested': 'Asked to change login email',
  'session.revoked': 'Logged out a device',
  'session.revoked_all_others': 'Logged out all other devices',
  'member.created': 'Added member',
  'member.imported': 'Imported members',
  'member.invite_sent': 'Sent invite',
  'member.invite_link': 'Created invite link',
  'member.password_reset_sent': 'Sent password reset',
  'member.updated': 'Updated member details',
  'membership.renewed': 'Renewed membership',
  'profile.section_edited': 'Edited page section',
  'profile.image_changed': 'Changed page image',
  'profile.publish_requested': 'Asked to publish page',
  'profile.published': 'Published page',
  'profile.version_restored': 'Restored earlier page version',
  'slug.requested': 'Asked for page address',
  'slug.changed': 'Changed page address',
  'media.uploaded': 'Uploaded file',
  'media.rejected_virus': 'Upload blocked (virus)',
  'category.created': 'Added category',
  'category.renamed': 'Renamed category',
  'category.merged': 'Merged categories',
  'team.created': 'Created team',
  'team.renamed': 'Renamed team',
  'team.assigned': 'Added to team',
  'team.unassigned': 'Removed from team',
  'team.rolled_over': 'Rolled teams over',
  'lt_term.created': 'Added LT term',
  'announcement.sent': 'Sent announcement',
  'enquiry.status_changed': 'Updated enquiry',
  'visitor.updated': 'Updated visitor request',
  'chapter_home.edited': 'Edited chapter page',
  'settings.changed': 'Changed settings',
  'email_template.changed': 'Edited email template',
  'email_template.restored': 'Restored email template',
  'data.exported': 'Exported all data',
  'audit.exported': 'Exported audit log',
};

export function actionLabel(action: string) {
  if (LABELS[action]) return LABELS[action];
  const m = /^(member|user)\.status\.(\w+)$/.exec(action);
  if (m) return `Status changed to ${m[2]?.replace('_', ' ')}`;
  const a = /^approval\.(\w+)_(approved|rejected)$/.exec(action);
  if (a) return `${a[2] === 'approved' ? 'Approved' : 'Rejected'} ${a[1]?.replace('_', ' ')}`;
  return action;
}

/** Action groups for the filter (prefix match). */
export const ACTION_GROUPS = [
  { value: 'auth', label: 'Logins and security', prefixes: ['auth.', 'session.'] },
  { value: 'member', label: 'Members and status', prefixes: ['member.', 'user.status.'] },
  { value: 'membership', label: 'Membership dates', prefixes: ['membership.'] },
  { value: 'page', label: 'Member pages', prefixes: ['profile.', 'slug.', 'media.'] },
  { value: 'approval', label: 'Approvals', prefixes: ['approval.'] },
  {
    value: 'chapter',
    label: 'Chapter, teams and LT',
    prefixes: ['team.', 'lt_term.', 'category.', 'chapter_home.', 'announcement.'],
  },
  { value: 'enquiry', label: 'Enquiries and visitors', prefixes: ['enquiry.', 'visitor.'] },
  {
    value: 'settings',
    label: 'Settings and exports',
    prefixes: ['settings.', 'audit.', 'email_template.', 'data.'],
  },
] as const;

/* ── Query ──────────────────────────────────────────────────────────────────────────────── */

export const auditFilter = z.object({
  actor: z
    .string()
    .trim()
    .max(64)
    .optional()
    .transform((v) => v || undefined),
  member: z.coerce.number().int().positive().optional().catch(undefined),
  group: z
    .enum(ACTION_GROUPS.map((g) => g.value) as [string, ...string[]])
    .optional()
    .catch(undefined),
  from: z.iso.date().optional().catch(undefined),
  to: z.iso.date().optional().catch(undefined),
  page: z.coerce.number().int().min(1).max(1000).optional().catch(undefined),
});
export type AuditFilter = z.infer<typeof auditFilter>;

const actorUser = alias(users, 'actor_user');
const PAGE = 50;

/** Entries about a member (as member or user) or done by them. */
async function memberScope(db: Db, chapterId: number, memberId: number): Promise<SQL | undefined> {
  const [m] = await db
    .select({ userId: members.userId })
    .from(members)
    .where(and(eq(members.id, memberId), eq(members.chapterId, chapterId)));
  if (!m) return sql`FALSE`;
  return or(
    and(eq(auditLogs.targetType, 'member'), eq(auditLogs.targetId, String(memberId))),
    and(eq(auditLogs.targetType, 'user'), eq(auditLogs.targetId, m.userId)),
    eq(auditLogs.actorUserId, m.userId),
  );
}

async function rows(db: Db, chapterId: number, f: Partial<AuditFilter>, limit: number, offset = 0) {
  const group = ACTION_GROUPS.find((g) => g.value === f.group);
  const where = and(
    eq(auditLogs.chapterId, chapterId),
    f.actor ? eq(auditLogs.actorUserId, f.actor) : undefined,
    f.member ? await memberScope(db, chapterId, f.member) : undefined,
    group ? or(...group.prefixes.map((p) => like(auditLogs.action, `${p}%`))) : undefined,
    f.from ? gte(auditLogs.createdAt, new Date(`${f.from}T00:00:00+05:30`)) : undefined,
    f.to ? lt(auditLogs.createdAt, new Date(`${addDays(f.to, 1)}T00:00:00+05:30`)) : undefined,
  );
  const list = await db
    .select({
      id: auditLogs.id,
      action: auditLogs.action,
      targetType: auditLogs.targetType,
      targetId: auditLogs.targetId,
      before: auditLogs.before,
      after: auditLogs.after,
      ip: auditLogs.ip,
      createdAt: auditLogs.createdAt,
      actorId: auditLogs.actorUserId,
      actorName: actorUser.name,
    })
    .from(auditLogs)
    .leftJoin(actorUser, eq(actorUser.id, auditLogs.actorUserId))
    .where(where)
    .orderBy(desc(auditLogs.createdAt), desc(auditLogs.id))
    .limit(limit + 1)
    .offset(offset);
  return {
    more: list.length > limit,
    entries: (await withTargets(db, list.slice(0, limit))).map((e) => ({
      ...e,
      label: actionLabel(e.action),
      changes: diff(e.before, e.after),
    })),
  };
}

/** Readable names for member and user targets. */
async function withTargets<T extends { targetType: string | null; targetId: string | null; after: unknown }>(
  db: Db,
  list: T[],
) {
  const memberIds = list
    .filter((e) => e.targetType === 'member')
    .map((e) => Number(e.targetId))
    .filter(Boolean);
  const userIds = list.filter((e) => e.targetType === 'user' && e.targetId).map((e) => e.targetId as string);
  const [ms, us] = await Promise.all([
    memberIds.length
      ? db
          .select({ id: members.id, name: users.name, business: members.businessName })
          .from(members)
          .innerJoin(users, eq(users.id, members.userId))
          .where(inArray(members.id, memberIds))
      : [],
    userIds.length
      ? db.select({ id: users.id, name: users.name }).from(users).where(inArray(users.id, userIds))
      : [],
  ]);
  const mName = new Map(ms.map((m) => [String(m.id), `${m.name} · ${m.business}`]));
  const uName = new Map(us.map((u) => [u.id, u.name]));
  return list.map((e) => ({
    ...e,
    target:
      e.targetType === 'member'
        ? (mName.get(e.targetId ?? '') ?? `Member ${e.targetId}`)
        : e.targetType === 'user'
          ? (uName.get(e.targetId ?? '') ?? null)
          : e.targetType === 'identifier'
            ? null // a hash of what was typed at a failed login; meaningless to read
            : e.targetType === 'device'
              ? // The id is a hash; the browser name (logged in `after`) is what people recognise.
                (((e.after as { device?: string } | null)?.device ?? 'a device') as string)
              : e.targetType
                ? `${e.targetType} ${e.targetId ?? ''}`.trim()
                : null,
  }));
}

/** FR-LT-010: all LT roles may read; filters are optional. */
export async function auditEntries(db: Db, actor: Actor | null, raw: unknown) {
  const me = await requirePermission(db, actor, 'audit.view');
  const f = auditFilter.parse(raw);
  const page = f.page ?? 1;
  return { filter: f, page, ...(await rows(db, me.chapterId, f, PAGE, (page - 1) * PAGE)) };
}

/** People who appear as actors, for the filter list. */
export async function auditActors(db: Db, actor: Actor | null) {
  const me = await requirePermission(db, actor, 'audit.view');
  return db
    .selectDistinct({ id: users.id, name: users.name })
    .from(auditLogs)
    .innerJoin(users, eq(users.id, auditLogs.actorUserId))
    .where(eq(auditLogs.chapterId, me.chapterId))
    .orderBy(users.name);
}

/** FR-LT-010: members see only their own activity (done by them or about them). */
export async function myActivity(db: Db, actor: Actor | null) {
  if (!actor?.memberId) return [];
  const me = await requirePermission(db, actor, 'audit.view.own', { memberId: actor.memberId });
  return (await rows(db, me.chapterId, { member: actor.memberId }, 50)).entries;
}

/* ── CSV export (President, Super Admin) ────────────────────────────────────────────────── */

export const csvCell = (v: string) => {
  // Neutralise spreadsheet formulas (CSV injection) and quote every cell.
  const safe = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
  return `"${safe.replace(/"/g, '""')}"`;
};

export const CSV_COLUMNS = ['Time (IST)', 'Actor', 'Action', 'Action code', 'Target', 'Changes', 'IP'];

export async function auditCsv(db: Db, actor: Actor | null, raw: unknown) {
  const me = await requirePermission(db, actor, 'audit.export');
  const f = auditFilter.parse(raw);
  const { entries } = await rows(db, me.chapterId, f, 10_000);
  await audit(db, {
    chapterId: me.chapterId,
    actorUserId: me.userId,
    action: 'audit.exported',
    targetType: 'audit',
    after: { ...f, rows: entries.length },
  });
  const lines = [
    CSV_COLUMNS.map(csvCell).join(','),
    ...entries.map((e) =>
      [
        formatDateTime(e.createdAt),
        e.actorName ?? 'System',
        e.label,
        e.action,
        e.target ?? '',
        e.changes.map((c) => `${c.field}: ${c.before} → ${c.after}`).join('; '),
        e.ip ?? '',
      ]
        .map(csvCell)
        .join(','),
    ),
  ];
  return `﻿${lines.join('\r\n')}\r\n`;
}

/* ── Dashboard lists (FR-LT-007, FR-NOTIF-009, FR-MSHIP-009) ───────────────────────────────── */

/** Recent activity for the dashboard (only for those who may read the audit log). */
export async function recentActivity(db: Db, actor: Actor | null, limit = 8) {
  const me = await requirePermission(db, actor, 'audit.view');
  return (await rows(db, me.chapterId, {}, limit)).entries;
}

/** Emails that failed or bounced in the last 30 days (plain recipient addresses included). */
export async function failedEmails(db: Db, chapterId: number, today = todayIn()) {
  return db
    .select({
      id: notificationLog.id,
      type: notificationLog.type,
      to: notificationLog.toEmail,
      status: notificationLog.status,
      error: notificationLog.error,
      at: notificationLog.createdAt,
      name: users.name,
    })
    .from(notificationLog)
    .leftJoin(users, eq(users.id, notificationLog.recipientUserId))
    .where(
      and(
        inArray(notificationLog.status, ['failed', 'bounced']),
        gte(notificationLog.createdAt, new Date(`${addDays(today, -29)}T00:00:00+05:30`)),
        or(eq(users.chapterId, chapterId), isNull(notificationLog.recipientUserId)),
      ),
    )
    .orderBy(desc(notificationLog.createdAt))
    .limit(20);
}

/**
 * D68: past the grace period while auto-hide is off, nothing changes on its own; the LT decides
 * (On hold or Deactivate). Lists active members whose expiry + grace has passed.
 */
export async function pastGrace(db: Db, chapterId: number, today = todayIn()) {
  if ((await getSetting(db, chapterId, 'membership', 'autoHideAfterGrace')) as boolean) return [];
  const grace = (await getSetting(db, chapterId, 'membership', 'graceDays')) as number;
  return db
    .select({
      id: members.id,
      name: users.name,
      business: members.businessName,
      expiresOn: members.expiresOn,
    })
    .from(members)
    .innerJoin(users, eq(users.id, members.userId))
    .where(
      and(
        eq(members.chapterId, chapterId),
        eq(members.status, 'active'),
        lt(members.expiresOn, addDays(today, -grace)),
      ),
    )
    .orderBy(members.expiresOn);
}
