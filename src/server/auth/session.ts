import 'server-only';
import { headers } from 'next/headers';
import { forbidden, redirect } from 'next/navigation';
import { cache } from 'react';
import type { Route } from 'next';
import { eq } from 'drizzle-orm';
import { getDb } from '@/db';
import { sessions } from '@/db/schema';
import { getSetting } from '@/server/settings';
import { clientIp } from '@/lib/rate-limit';
import { touchIdleClock } from './idle';
import type { Permission } from '@/server/rbac/permissions';
import { hasPermission } from '@/server/rbac/require';
import { canEnter, getActor, type Actor, type Area } from './actor';
import { getAuth } from './index';

/** Better Auth session for this request (cached per request). */
export const getSession = cache(async () => getAuth().api.getSession({ headers: await headers() }));

type ActorState = { actor: Actor | null; reason?: 'inactive' | 'idle' };

/**
 * The logged-in, active actor for this request (cached). A session whose account is no longer active,
 * or a Super Admin/LT session idle past the limit, is ended and reported with a reason.
 */
export const getActorState = cache(async (): Promise<ActorState> => {
  const session = await getSession();
  if (!session) return { actor: null };
  const db = getDb();
  const actor = await getActor(db, session.user.id);
  if (!actor) {
    await db.delete(sessions).where(eq(sessions.userId, session.user.id)); // suspended/deactivated
    return { actor: null, reason: 'inactive' };
  }
  if (actor.isSuperAdmin || actor.ltRoles.length > 0) {
    const minutes = await getSetting(db, actor.chapterId, 'security', 'sessionIdleMinutesAdmin');
    if (!(await touchIdleClock(session.session.token, minutes))) {
      await db.delete(sessions).where(eq(sessions.token, session.session.token));
      return { actor: null, reason: 'idle' };
    }
  }
  return { actor };
});

export const getCurrentActor = cache(async (): Promise<Actor | null> => (await getActorState()).actor);

/** Guests go to /login?next=<this page> (with a reason when a session just ended). */
export async function requireActor(): Promise<Actor> {
  const { actor, reason } = await getActorState();
  const path = (await headers()).get('x-pathname') ?? '/';
  if (!actor)
    redirect(`/login?next=${encodeURIComponent(path)}${reason ? `&reason=${reason}` : ''}` as Route);
  // Required 2FA not set up yet: every logged-in page sends them to enrolment (FR-AUTH-007).
  if (actor.mfaSetupRequired) redirect('/login/2fa/setup');
  // DPDP consent (NFR-COMP-001): members agree to the privacy notice once before using the app.
  if (actor.consentRequired) redirect('/consent' as Route);
  return actor;
}

/** Logged-in area guard for layouts and pages: guests → login, wrong role → 403 (FR-AUTH-008). */
export async function requireArea(area: Area): Promise<Actor> {
  const actor = await requireActor();
  if (!canEnter(actor, area)) forbidden();
  return actor;
}

/** Page guard: area access plus a specific permission (guests → login, others → 403). */
export async function requirePagePermission(area: Area, key: Permission): Promise<Actor> {
  const actor = await requireArea(area);
  if (!(await hasPermission(getDb(), actor, key))) forbidden();
  return actor;
}

/** IP (last proxy hop) and browser for audit rows. */
export async function requestMeta() {
  const h = await headers();
  return { ip: clientIp(h), userAgent: h.get('user-agent') };
}
