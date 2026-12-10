import { and, eq, gte, lte } from 'drizzle-orm';
import type { Db } from '@/db';
import { ltTerms, members, users, type LtRole } from '@/db/schema';
import { todayIn } from '@/lib/format';
import { getSetting } from '@/server/settings';

/**
 * Who is acting (plan/04 RBAC). Resolved from the database on every request, so a role change or
 * an ended LT term takes effect immediately (no role stored in the cookie).
 */
export type Actor = {
  userId: string;
  chapterId: number;
  name: string;
  email: string;
  isSuperAdmin: boolean;
  /** Roles from LT terms active today in Asia/Kolkata (ROLE-001/002). */
  ltRoles: LtRole[];
  memberId: number | null;
  businessName: string | null;
  twoFactorEnabled: boolean;
  /**
   * LT or Super Admin without 2FA while the Super Admin setting requires it (FR-AUTH-007).
   * Such an actor has no permissions and is sent to /login/2fa/setup until enrolled.
   */
  mfaSetupRequired: boolean;
  /** A member who hasn't agreed to the privacy notice yet (NFR-COMP-001): sent to /consent once. */
  consentRequired: boolean;
};

export type Area = 'app' | 'lt' | 'admin';

export async function getActor(db: Db, userId: string, today = todayIn()): Promise<Actor | null> {
  const [user] = await db.select().from(users).where(eq(users.id, userId));
  if (!user || user.status !== 'active') return null;
  const [terms, [member], required] = await Promise.all([
    db
      .select({ role: ltTerms.role })
      .from(ltTerms)
      .where(and(eq(ltTerms.userId, userId), lte(ltTerms.startsOn, today), gte(ltTerms.endsOn, today))),
    db
      .select({ id: members.id, businessName: members.businessName })
      .from(members)
      .where(eq(members.userId, userId)),
    getSetting(db, user.chapterId, 'access', 'ltTwoFactorRequired'),
  ]);
  const ltRoles = [...new Set(terms.map((t) => t.role))];
  const privileged = user.isSuperAdmin || ltRoles.length > 0;
  return {
    userId,
    chapterId: user.chapterId,
    name: user.name,
    email: user.email,
    isSuperAdmin: user.isSuperAdmin,
    ltRoles,
    memberId: member?.id ?? null,
    businessName: member?.businessName ?? null,
    twoFactorEnabled: user.twoFactorEnabled,
    mfaSetupRequired: required && privileged && !user.twoFactorEnabled,
    consentRequired: !!member && !user.consentAt,
  };
}

/** Which logged-in areas an actor may open. Super Admin can also open the LT panel (FR-SET-015). */
export function canEnter(actor: Actor, area: Area): boolean {
  if (actor.mfaSetupRequired) return false;
  if (area === 'admin') return actor.isSuperAdmin;
  if (area === 'lt') return actor.isSuperAdmin || actor.ltRoles.length > 0;
  return actor.memberId !== null; // /app needs a member record (LT are members too)
}

/** Landing page after login (FR-AUTH-008, ROLE-007). */
export function roleHome(actor: Actor): '/admin' | '/lt' | '/app' {
  if (actor.isSuperAdmin) return '/admin';
  if (actor.ltRoles.length > 0) return '/lt';
  return '/app';
}

const ROLE_LABEL: Record<LtRole, string> = {
  president: 'President',
  vice_president: 'Vice President',
  secretary: 'Secretary',
  treasurer: 'Treasurer',
};

export function roleLabel(actor: Actor): string {
  if (actor.isSuperAdmin) return 'Super Admin';
  if (actor.ltRoles.length) return actor.ltRoles.map((r) => ROLE_LABEL[r]).join(' · ');
  return 'Member';
}
