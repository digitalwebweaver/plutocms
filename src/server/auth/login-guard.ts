import type { Db } from '@/db';
import { extend, hit, minutesLeft, peek, reset } from '@/lib/rate-limit';
import { getSetting } from '@/server/settings';

/**
 * Lockout and request limits (FR-AUTH-012/013). Keys use what the visitor typed (email or mobile),
 * so an unknown account locks exactly like a real one and nothing is revealed.
 */
const norm = (s: string) => s.trim().toLowerCase();
const failKey = (identifier: string) => `login-fail:${norm(identifier)}`;

export const LIMITS = {
  /**
   * Per IP, every password login attempt. Generous on purpose: a whole chapter can log in from the
   * meeting venue's Wi-Fi (one IP); per-account lockout is what stops password guessing.
   */
  loginPerIp: { limit: 100, windowSeconds: 15 * 60 },
  resetPerEmail: { limit: 3, windowSeconds: 15 * 60 },
  resetPerIp: { limit: 10, windowSeconds: 15 * 60 },
  /** Login codes by email (D100): a few per account, more per IP (shared Wi-Fi at the venue). */
  codePerIdentifier: { limit: 3, windowSeconds: 15 * 60 },
  codePerIp: { limit: 20, windowSeconds: 15 * 60 },
} as const;

export const tooManyMessage = (seconds: number) =>
  `Too many attempts. Try again in ${minutesLeft(seconds)} minute${minutesLeft(seconds) === 1 ? '' : 's'}.`;

async function policy(db: Db, chapterId: number) {
  const [threshold, minutes] = await Promise.all([
    getSetting(db, chapterId, 'security', 'lockoutThreshold'),
    getSetting(db, chapterId, 'security', 'lockoutMinutes'),
  ]);
  return { threshold, lockSeconds: minutes * 60 };
}

/** Locked after `threshold` failures; stays locked even with the right password until it expires. */
export async function loginLock(db: Db, chapterId: number, identifier: string) {
  const { threshold } = await policy(db, chapterId);
  const { count, retryAfterSeconds } = await peek(failKey(identifier));
  return count >= threshold ? { locked: true as const, retryAfterSeconds } : { locked: false as const };
}

export async function recordLoginFailure(db: Db, chapterId: number, identifier: string) {
  const { threshold, lockSeconds } = await policy(db, chapterId);
  const { count } = await hit(failKey(identifier), threshold, lockSeconds);
  // The lockout lasts the full period from the failure that triggered it.
  if (count >= threshold) await extend(failKey(identifier), lockSeconds);
}

export async function clearLoginFailures(identifier: string) {
  await reset(failKey(identifier));
}

/** Check one or more limits; returns the longest wait if any is exceeded. */
export async function limit(...checks: { key: string; limit: number; windowSeconds: number }[]) {
  const results = await Promise.all(checks.map((c) => hit(c.key, c.limit, c.windowSeconds)));
  const blocked = results.filter((r) => !r.allowed);
  return blocked.length
    ? { allowed: false as const, retryAfterSeconds: Math.max(...blocked.map((b) => b.retryAfterSeconds)) }
    : { allowed: true as const };
}
