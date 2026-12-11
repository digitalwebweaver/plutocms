import { drizzle } from 'drizzle-orm/mysql2';
import mysql from 'mysql2/promise';
import * as schema from './schema';

/**
 * Pool options shared by the app, seed scripts and tests.
 * - utf8mb4 end to end (NFR-I18N-001); collation utf8mb4_unicode_ci works on MySQL 8 and MariaDB 10.4.
 * - datetimes in UTC; DATE columns as 'YYYY-MM-DD' strings so dates never shift by time zone.
 */
export function createPool(url: string) {
  const pool = mysql.createPool({
    uri: url,
    charset: 'UTF8MB4_UNICODE_CI',
    timezone: 'Z',
    dateStrings: ['DATE'],
    // JSON always arrives as text, parsed once by the json() column type. MySQL 8 and MariaDB 10.5+
    // flag JSON columns and mysql2 would parse them itself (a JSON string value then fails to parse twice).
    jsonStrings: true,
    connectionLimit: 10,
  });
  // Session time zone UTC too: CURRENT_TIMESTAMP defaults and NOW() must match the driver's 'Z'
  // (a server on local time, e.g. XAMPP on IST, would otherwise store times 5½ h off).
  pool.pool.on('connection', (c) => c.query("SET time_zone = '+00:00'"));
  return pool;
}

export function createDb(url: string) {
  return drizzle({ client: createPool(url), schema, mode: 'default' });
}

/** Drizzle database with the full schema; `$client` is the mysql2 pool. */
export type Db = ReturnType<typeof createDb>;

// One pool per process (survives Next.js dev hot reloads).
const globalForDb = globalThis as unknown as { db?: Db };

/** App database. ponytail: reads DATABASE_URL directly until src/lib/env.ts validates env in 0D. */
export function getDb(): Db {
  if (!globalForDb.db) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error('DATABASE_URL is not set');
    globalForDb.db = createDb(url);
  }
  return globalForDb.db;
}

/** Close the shared pool if it was opened (CLI scripts: an open pool keeps Node running). */
export async function closeDb() {
  if (globalForDb.db) {
    await globalForDb.db.$client.end();
    globalForDb.db = undefined;
  }
}
