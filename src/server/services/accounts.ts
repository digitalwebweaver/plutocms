import { and, count, eq, ne } from 'drizzle-orm';
import type { Db } from '@/db';
import { sessions, users } from '@/db/schema';
import type { Actor } from '@/server/auth/actor';
import { ForbiddenError, requirePermission } from '@/server/rbac/require';
import { audit } from './audit';

/**
 * Account lifecycle (FR-AUTH-014): invited → active ⇄ suspended → deactivated → (reactivate) active.
 * Suspending or deactivating ends every session immediately. A member who leaves is deactivated:
 * data kept, reactivation restores everything (Q6).
 */
export type AccountStatus = 'active' | 'suspended' | 'deactivated';

const ALLOWED: Record<string, AccountStatus[]> = {
  invited: ['suspended', 'deactivated'],
  active: ['suspended', 'deactivated'],
  suspended: ['active', 'deactivated'],
  deactivated: ['active'],
};

export class AccountError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AccountError';
  }
}

export async function setAccountStatus(
  db: Db,
  actor: Actor | null,
  userId: string,
  next: AccountStatus,
  meta: { reason?: string; ip?: string | null; userAgent?: string | null } = {},
) {
  const me = await requirePermission(db, actor, 'member.status');
  const [target] = await db
    .select({
      id: users.id,
      status: users.status,
      isSuperAdmin: users.isSuperAdmin,
      chapterId: users.chapterId,
    })
    .from(users)
    .where(and(eq(users.id, userId), eq(users.chapterId, me.chapterId)));
  if (!target) throw new AccountError('Account not found');
  if (target.id === me.userId) throw new AccountError('You can’t change the status of your own account.');
  if (target.isSuperAdmin && !me.isSuperAdmin) throw new ForbiddenError('settings.manage');
  if (target.status === next) return { changed: false };
  if (!ALLOWED[target.status]?.includes(next)) {
    throw new AccountError(`An account that is ${target.status} can’t be changed to ${next}.`);
  }

  // The last active Super Admin can't be suspended or deactivated (requirements/01 business rules).
  if (target.isSuperAdmin && next !== 'active') {
    const [others] = await db
      .select({ n: count() })
      .from(users)
      .where(
        and(
          eq(users.chapterId, target.chapterId),
          eq(users.isSuperAdmin, true),
          eq(users.status, 'active'),
          ne(users.id, target.id),
        ),
      );
    if ((others?.n ?? 0) === 0)
      throw new AccountError('This is the only active Super Admin. Add another one first.');
  }

  await db.transaction(async (tx) => {
    await tx.update(users).set({ status: next }).where(eq(users.id, target.id));
    if (next !== 'active') await tx.delete(sessions).where(eq(sessions.userId, target.id));
  });
  await audit(db, {
    chapterId: me.chapterId,
    actorUserId: me.userId,
    action: `user.status.${next}`,
    targetType: 'user',
    targetId: target.id,
    before: { status: target.status },
    after: { status: next, reason: meta.reason ?? null },
    ip: meta.ip,
    userAgent: meta.userAgent,
  });
  // ponytail: member-record status, page hiding (FR-MEM-006) and the member's notice email come with 2A/4D.
  return { changed: true };
}
