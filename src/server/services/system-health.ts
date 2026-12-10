import { sql } from 'drizzle-orm';
import type { Db } from '@/db';
import { getRedis, lastBackupKey, workerHeartbeatKey } from '@/lib/redis';

type State = 'ok' | 'down';

async function check<T>(fn: () => Promise<T>): Promise<{ state: State; value: T | null }> {
  try {
    const value = await Promise.race([
      fn(),
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error('timeout')), 1_500)),
    ]);
    return { state: 'ok', value };
  } catch {
    return { state: 'down', value: null };
  }
}

/**
 * System health for the Super Admin dashboard (FR-SET-015): database, Redis, the worker (its heartbeat key,
 * refreshed every 30 s) and the last backup (written by the Phase 8 backup job; none before that).
 */
export async function systemHealth(db: Db) {
  const [database, redis] = await Promise.all([
    check(() => db.execute(sql`SELECT 1`)),
    check(() => getRedis().mget(workerHeartbeatKey(), lastBackupKey())),
  ]);
  const [beat, backup] = redis.value ?? [null, null];
  return {
    db: database.state,
    redis: redis.state,
    // Without Redis the worker can't run jobs either.
    worker: (redis.state === 'ok' && beat ? 'ok' : 'down') as State,
    workerSeenAt: beat ? new Date(beat) : null,
    lastBackupAt: backup ? new Date(backup) : null,
  };
}
