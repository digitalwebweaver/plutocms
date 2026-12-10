import { sql } from 'drizzle-orm';
import { getDb } from '@/db';
import { getRedis } from '@/lib/redis';

export const dynamic = 'force-dynamic';

const TIMEOUT_MS = 1_500;

async function check(fn: () => Promise<unknown>): Promise<'ok' | 'down'> {
  try {
    await Promise.race([
      fn(),
      new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), TIMEOUT_MS)),
    ]);
    return 'ok';
  } catch {
    return 'down';
  }
}

/** Liveness for Coolify and the uptime monitor (plan/09). Reveals only up/down, never errors. */
export async function GET() {
  const [db, redis] = await Promise.all([
    check(() => getDb().execute(sql`SELECT 1`)),
    check(() => getRedis().ping()),
  ]);
  const ok = db === 'ok' && redis === 'ok';
  return Response.json(
    { status: ok ? 'ok' : 'degraded', db, redis },
    { status: ok ? 200 : 503, headers: { 'Cache-Control': 'no-store' } },
  );
}
