import type { Db } from '@/db';
import type { LtRole } from '@/db/schema';
import type { Actor } from '@/server/auth/actor';
import { getSetting } from '@/server/settings';
import { can, type OwnedResource, type Permission, type PermissionContext } from './permissions';

/** Thrown when an actor lacks a permission (→ HTTP 403 / forbidden()). */
export class ForbiddenError extends Error {
  readonly status = 403;
  constructor(readonly permission: Permission) {
    super(`Forbidden: ${permission}`);
    this.name = 'ForbiddenError';
  }
}

async function contextFor(
  db: Db,
  actor: Actor | null,
  key: Permission,
): Promise<PermissionContext | undefined> {
  if (key !== 'chapter_home.edit' || !actor) return undefined;
  const editors = (await getSetting(db, actor.chapterId, 'chapter_home', 'editorRoles')) as readonly LtRole[];
  return { chapterHomeEditors: editors };
}

export async function hasPermission(db: Db, actor: Actor | null, key: Permission, resource?: OwnedResource) {
  return can(actor, key, resource, await contextFor(db, actor, key));
}

/**
 * Central server-side check (ROLE-006, NFR-SEC-002): every Server Action, Route Handler, page loader
 * and mutating service calls this. Never rely on hidden UI.
 */
export async function requirePermission(
  db: Db,
  actor: Actor | null,
  key: Permission,
  resource?: OwnedResource,
): Promise<Actor> {
  if (!actor || !(await hasPermission(db, actor, key, resource))) throw new ForbiddenError(key);
  return actor;
}

/** ROLE-008: an LT member cannot approve their own request; another LT member or the Super Admin must. */
export function assertNotSelf(actor: Actor, requestedByUserId: string | null) {
  if (requestedByUserId && requestedByUserId === actor.userId) throw new ForbiddenError('approval.act');
}
