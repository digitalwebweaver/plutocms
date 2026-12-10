import { Redis } from 'ioredis';
import { getEnv } from './env';

const globalForRedis = globalThis as unknown as { redis?: Redis };

/** Shared Redis connection (rate limits, settings cache, BullMQ producers). One per process. */
export function getRedis(): Redis {
  if (!globalForRedis.redis) {
    globalForRedis.redis = new Redis(getEnv().REDIS_URL, {
      // Required by BullMQ; commands wait for reconnect instead of failing mid-job.
      maxRetriesPerRequest: null,
      connectTimeout: 2_000,
    });
  }
  return globalForRedis.redis;
}

/** New connection for a BullMQ Worker (workers block, so they can't share). */
export function createRedisConnection(): Redis {
  return new Redis(getEnv().REDIS_URL, { maxRetriesPerRequest: null });
}

/**
 * A database was dropped and rebuilt under the same name (smoke run, integration tests, db:reset): forget
 * what Redis still holds for it (cached settings, maintenance flag, worker heartbeat, job queues).
 */
export async function forgetDatabase(name: string) {
  const r = new Redis(getEnv().REDIS_URL, { maxRetriesPerRequest: 1, connectTimeout: 2_000 });
  try {
    // Its job queues too (src/jobs/queues.ts prefix `bull-<db>`): a scheduled job that came due while the
    // machine slept would otherwise run against the new database the moment a worker starts.
    const keys = [...(await r.keys(`settings:${name}:*`)), ...(await r.keys(`bull-${name}:*`))];
    await r.del(`maintenance:${name}`, `worker:${name}`, ...keys);
  } finally {
    r.disconnect();
  }
}

/** Database name: Redis keys are scoped by it (dev, smoke and test databases share one Redis). */
export const dbScope = () => new URL(process.env.DATABASE_URL ?? 'mysql://localhost/app').pathname.slice(1);
/** Holds the maintenance message while maintenance mode is on (written by the settings service). */
export const maintenanceKey = () => `maintenance:${dbScope()}`;
/** Set by the worker every 30 s with a 90 s expiry: present = the worker is running (/admin health). */
export const workerHeartbeatKey = () => `worker:${dbScope()}`;
/** Set by the backup job after each successful backup (Phase 8): ISO time of the last one. */
export const lastBackupKey = () => `backup:${dbScope()}:last`;
