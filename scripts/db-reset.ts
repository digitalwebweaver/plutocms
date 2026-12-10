/**
 * pnpm db:reset --yes : DROP the development database, recreate it, run every migration and seed the
 * test roster. Destroys all data in that database. Refuses to run without --yes or against production.
 * --real : the real chapter instead (roster/ folder) + only the Super Admin test login, like a live site.
 */
import { rmSync } from 'node:fs';
import { migrate } from 'drizzle-orm/mysql2/migrator';
import mysql from 'mysql2/promise';
import { forgetDatabase } from '../src/lib/redis';
import { createDb } from '../src/db';
import { seedTest } from '../src/db/seed';
import { seedReal } from '../src/db/seed-real';
import { fixtureUsers } from '../tests/fixtures/users';

if (!process.argv.includes('--yes')) {
  console.error('This deletes every row in the development database. Re-run with: pnpm db:reset --yes');
  process.exit(1);
}
if (process.env.NODE_ENV === 'production') throw new Error('Refusing to reset in production');

const url = new URL(process.env.DATABASE_URL ?? '');
const name = url.pathname.slice(1);
if (!name) throw new Error('DATABASE_URL has no database name');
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
  const real = process.argv.includes('--real');
  const { chapterId } = await seedTest(
    db,
    {
      chapterDomain: process.env.CHAPTER_DOMAIN ?? 'lvbpluto.com',
      superAdminEmail: process.env.SUPER_ADMIN_EMAIL ?? 'admin@example.com',
      superAdminPassword: process.env.SUPER_ADMIN_PASSWORD || undefined,
      authSecret: process.env.BETTER_AUTH_SECRET,
    },
    real ? fixtureUsers.filter((f) => f.superAdmin) : fixtureUsers,
  );
  if (real) console.log(`Real roster: ${(await seedReal(db, chapterId)).members} members.`);
} finally {
  await db.$client.end();
}
// Cached member pages (Next data cache) would show the old database's content.
rmSync('.next/cache/fetch-cache', { recursive: true, force: true });
console.log(
  `Database ${name} reset: migrations applied, ${process.argv.includes('--real') ? 'real chapter' : 'test accounts'} seeded.`,
);
