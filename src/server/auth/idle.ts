import { createHash } from 'node:crypto';
import { getRedis } from '@/lib/redis';

/**
 * Idle timeout for Super Admin and LT (FR-AUTH-009, default 30 minutes): each request pushes the
 * expiry forward; no request for that long ends the session. Members keep Better Auth's 30-day rolling
 * session. Tracked in Redis because Better Auth only updates the session row once a day.
 */
const key = (sessionToken: string) =>
  `idle:${createHash('sha256').update(sessionToken).digest('hex').slice(0, 32)}`;

/** Start the clock (called when any session is created). */
export async function startIdleClock(sessionToken: string, minutes: number) {
  await getRedis().set(key(sessionToken), '1', 'EX', minutes * 60);
}

/**
 * True if the session is still within its idle window (and extends it). Fails open if Redis is
 * unreachable, so a Redis outage doesn't log every admin out.
 */
export async function touchIdleClock(sessionToken: string, minutes: number): Promise<boolean> {
  try {
    const alive = await getRedis().expire(key(sessionToken), minutes * 60);
    return alive === 1;
  } catch {
    return true;
  }
}
