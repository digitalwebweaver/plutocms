import { getRedis } from './redis';

/**
 * Redis fixed-window counter (NFR-SEC-008). One INCR per attempt; the window starts at the first hit.
 * ponytail: fixed window allows up to 2× the limit across a window edge; switch to a sliding window
 * (sorted set) if that ever matters for a limit.
 */
export async function hit(key: string, limit: number, windowSeconds: number) {
  const k = `rl:${key}`;
  const res = await getRedis().multi().incr(k).expire(k, windowSeconds, 'NX').ttl(k).exec();
  const count = Number(res?.[0]?.[1] ?? 0);
  const ttl = Math.max(Number(res?.[2]?.[1] ?? windowSeconds), 1);
  return { allowed: count <= limit, count, retryAfterSeconds: ttl };
}

/** Current count without adding a hit. */
export async function peek(key: string) {
  const k = `rl:${key}`;
  const [count, ttl] = await Promise.all([getRedis().get(k), getRedis().ttl(k)]);
  return { count: Number(count ?? 0), retryAfterSeconds: Math.max(ttl, 0) };
}

export async function extend(key: string, seconds: number) {
  await getRedis().expire(`rl:${key}`, seconds);
}

export async function reset(key: string) {
  await getRedis().del(`rl:${key}`);
}

/**
 * Client IP as seen by our reverse proxy: the LAST X-Forwarded-For entry, which the proxy appends.
 * Earlier entries come from the client and can be forged, so they're never trusted.
 */
export function clientIp(headers: Headers) {
  const hops =
    headers
      .get('x-forwarded-for')
      ?.split(',')
      .map((h) => h.trim())
      .filter(Boolean) ?? [];
  return hops.at(-1) || headers.get('x-real-ip') || 'local';
}

export const minutesLeft = (seconds: number) => Math.max(1, Math.ceil(seconds / 60));
