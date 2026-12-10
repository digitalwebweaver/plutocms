import type { Route } from 'next';
import { canEnter, roleHome, type Actor, type Area } from './actor';

const AREAS: Area[] = ['app', 'lt', 'admin'];

/**
 * Where to send a user after login (FR-AUTH-008): the requested deep link if it is a safe,
 * same-site path the role may open; otherwise the role's dashboard.
 */
export function safeNext(next: string | null | undefined, actor: Actor): Route {
  if (actor.mfaSetupRequired) return '/login/2fa/setup' as Route;
  if (actor.consentRequired) return '/consent' as Route;
  const home = roleHome(actor);
  if (!next) return home;
  // Same-site paths only: no "//evil.com", no backslash tricks, no control characters.
  if (!/^\/(?![/\\])[^\\\s]*$/.test(next) || next.length > 500) return home;
  const path = next.split(/[?#]/)[0] ?? '';
  if (path === '/login' || path.startsWith('/login/')) return home;
  const area = path.split('/')[1] as Area;
  if (AREAS.includes(area) && !canEnter(actor, area)) return home;
  return next as Route; // validated above: same-site path the role may open
}
