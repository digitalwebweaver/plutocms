import type { LtRole } from '@/db/schema';
import type { Actor } from '@/server/auth/actor';

/**
 * Permission keys and the role → permission matrix (requirements/14, ROLE-001…006).
 * Permissions attach to roles, never to people; LT roles come from active lt_terms (resolved per
 * request in getActor). Chapter-team positions grant nothing (FR-TEAM-011).
 */
export const PERMISSIONS = [
  'profile.edit.own',
  'profile.edit.any',
  'member.create',
  'member.import',
  'member.status',
  'member.password_reset',
  'approval.act',
  'membership.manage',
  'membership.view.own',
  'team.manage',
  'chapter_home.edit',
  'enquiry.visitor.manage',
  'enquiry.member.own',
  'enquiry.member.any',
  'announcement.send',
  'analytics.chapter',
  'analytics.own',
  'lt_term.manage',
  'audit.view',
  'audit.view.own',
  'audit.export',
  'data.export.any',
  'data.export.own',
  'settings.manage',
  'system.backup',
  'system.maintenance',
] as const;

export type Permission = (typeof PERMISSIONS)[number];
export type Role = 'super_admin' | LtRole | 'member';

/** What every account with a member record may do with its *own* data. */
const MEMBER: Permission[] = [
  'profile.edit.own',
  'membership.view.own',
  'enquiry.member.own',
  'analytics.own',
  'audit.view.own',
  'data.export.own',
];

/** Shared by all four LT roles (ROLE-003, Q1: all four have full member-edit access). */
const LT: Permission[] = [
  ...MEMBER,
  'profile.edit.any',
  'member.create',
  'member.import',
  'member.status',
  'member.password_reset',
  'approval.act',
  'membership.manage',
  'team.manage',
  'enquiry.visitor.manage',
  'enquiry.member.any',
  'announcement.send',
  'analytics.chapter',
  'audit.view', // read-only for VP, Secretary, Treasurer: viewing is the permission
];

export const ROLE_PERMISSIONS: Record<Role, readonly Permission[]> = {
  member: MEMBER,
  vice_president: LT,
  secretary: LT,
  treasurer: LT,
  president: [...LT, 'chapter_home.edit', 'lt_term.manage', 'audit.export', 'data.export.any'],
  super_admin: PERMISSIONS,
};

/** `*.own` keys and the wider key that covers anyone's resource. */
export const OWN_TO_ANY: Partial<Record<Permission, Permission>> = {
  'profile.edit.own': 'profile.edit.any',
  'membership.view.own': 'membership.manage',
  'enquiry.member.own': 'enquiry.member.any',
  'analytics.own': 'analytics.chapter',
  'audit.view.own': 'audit.view',
  'data.export.own': 'data.export.any',
};

export type PermissionContext = {
  /** FR-SET-009: which LT roles may edit the chapter home page (default: all four). */
  chapterHomeEditors: readonly LtRole[];
};

export const defaultContext: PermissionContext = {
  chapterHomeEditors: ['president', 'vice_president', 'secretary', 'treasurer'],
};

export function rolesOf(actor: Actor | null): Role[] {
  if (!actor) return [];
  const roles: Role[] = [...actor.ltRoles];
  if (actor.isSuperAdmin) roles.push('super_admin');
  if (actor.memberId !== null) roles.push('member');
  return roles;
}

/** Union of the actor's role permissions, with setting-dependent ones applied. */
export function permissionsFor(
  actor: Actor | null,
  ctx: PermissionContext = defaultContext,
): Set<Permission> {
  // Until required 2FA is set up, a privileged account can do nothing (FR-AUTH-007).
  if (actor?.mfaSetupRequired) return new Set();
  const roles = rolesOf(actor);
  const set = new Set<Permission>(roles.flatMap((r) => ROLE_PERMISSIONS[r]));
  if (actor && actor.ltRoles.some((r) => ctx.chapterHomeEditors.includes(r))) set.add('chapter_home.edit');
  return set;
}

/** The resource an `*.own` permission is checked against. */
export type OwnedResource = { memberId: number | null };

/**
 * Can this actor do this? For `*.own` keys with a resource, the resource must be the actor's own
 * (IDOR protection, NFR-SEC-002) unless the actor holds the wider `*.any` key.
 */
export function can(
  actor: Actor | null,
  key: Permission,
  resource?: OwnedResource,
  ctx: PermissionContext = defaultContext,
): boolean {
  const perms = permissionsFor(actor, ctx);
  if (!perms.has(key)) return false;
  const wider = OWN_TO_ANY[key];
  if (!resource || !wider) return true;
  if (perms.has(wider)) return true;
  return actor?.memberId !== null && actor?.memberId === resource.memberId;
}
