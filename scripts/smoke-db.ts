/**
 * Fresh database for the smoke tests: <DATABASE_URL db>_smoke, dropped, recreated, migrated and seeded with
 * the test roster on every run. Keeps the developer's own database free of test accounts.
 * Prints the URL (only) so scripts/smoke.sh can export it.
 */
import { migrate } from 'drizzle-orm/mysql2/migrator';
import mysql from 'mysql2/promise';
import { forgetDatabase } from '../src/lib/redis';
import { createDb } from '../src/db';
import { seedTest } from '../src/db/seed';
import { fixtureUsers } from '../tests/fixtures/users';

const base = process.env.DATABASE_URL;
if (!base) throw new Error('DATABASE_URL is not set');
const url = new URL(base);
const name = `${url.pathname.slice(1).replace(/_smoke$/, '')}_smoke`;
url.pathname = `/${name}`;

const server = new URL(url);
server.pathname = '/';
const conn = await mysql.createConnection(server.toString());
await conn.query(`DROP DATABASE IF EXISTS \`${name}\``);
await conn.query(`CREATE DATABASE \`${name}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
await conn.end();
await forgetDatabase(name); // cached settings of the old database

const db = createDb(url.toString());
try {
  await migrate(db, { migrationsFolder: 'drizzle' });
  await seedTest(
    db,
    {
      chapterDomain: process.env.CHAPTER_DOMAIN ?? 'lvbpluto.com',
      superAdminEmail: process.env.SUPER_ADMIN_EMAIL ?? 'admin@example.com',
      authSecret: process.env.BETTER_AUTH_SECRET,
    },
    fixtureUsers,
  );
} finally {
  await db.$client.end();
}
console.log(url.toString());
