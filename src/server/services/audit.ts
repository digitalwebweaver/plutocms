import { and, count, eq } from 'drizzle-orm';
import type { Db } from '@/db';
import { auditLogs } from '@/db/schema';
import { maskIp } from '@/server/auth/device';

/**
 * Audit trail (FR-AUTH-015, FR-LT-010, NFR-SEC-011). Append-only. IPs are stored masked (/24).
 * Action keys are dotted, e.g. `auth.login`, `user.status.suspended`, `lt_term.created`.
 */
export type AuditEntry = {
  chapterId: number;
  actorUserId?: string | null;
  action: string;
  targetType?: string | null;
  targetId?: string | number | null;
  before?: unknown;
  after?: unknown;
  ip?: string | null;
  userAgent?: string | null;
};

export async function audit(db: Db, e: AuditEntry) {
  await db.insert(auditLogs).values({
    chapterId: e.chapterId,
    actorUserId: e.actorUserId ?? null,
    action: e.action,
    targetType: e.targetType ?? null,
    targetId: e.targetId === undefined || e.targetId === null ? null : String(e.targetId),
    before: e.before ?? null,
    after: e.after ?? null,
    ip: e.ip ? maskIp(e.ip) : null,
    userAgent: e.userAgent?.slice(0, 500) ?? null,
  });
}

/** Logins are recorded with the device fingerprint as target, so known devices can be looked up. */
export async function loginsFromDevice(db: Db, userId: string, device: string) {
  const [row] = await db
    .select({ n: count() })
    .from(auditLogs)
    .where(
      and(
        eq(auditLogs.actorUserId, userId),
        eq(auditLogs.action, 'auth.login'),
        eq(auditLogs.targetId, device),
      ),
    );
  return row?.n ?? 0;
}

export async function loginCount(db: Db, userId: string) {
  const [row] = await db
    .select({ n: count() })
    .from(auditLogs)
    .where(and(eq(auditLogs.actorUserId, userId), eq(auditLogs.action, 'auth.login')));
  return row?.n ?? 0;
}
