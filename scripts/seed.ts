/** pnpm db:seed (base data) · db:seed:test (+ test fixtures) · db:seed:real (+ the real roster, roster/). Idempotent. */
import { createDb } from '../src/db';
import { seedBase, seedTest } from '../src/db/seed';
import { seedReal } from '../src/db/seed-real';
import { fixtureUsers } from '../tests/fixtures/users';

const url = process.env.DATABASE_URL;
const superAdminEmail = process.env.SUPER_ADMIN_EMAIL;
if (!url) throw new Error('DATABASE_URL is not set (copy .env.example to .env.local)');
if (!superAdminEmail) throw new Error('SUPER_ADMIN_EMAIL is not set');

const opts = {
  chapterDomain: process.env.CHAPTER_DOMAIN ?? 'lvbpluto.com',
  superAdminEmail,
  superAdminPassword: process.env.SUPER_ADMIN_PASSWORD || undefined,
  authSecret: process.env.BETTER_AUTH_SECRET,
};
const db = createDb(url);
const withFixtures = process.argv.includes('--test');

try {
  const { chapterId } = withFixtures ? await seedTest(db, opts, fixtureUsers) : await seedBase(db, opts);
  if (process.argv.includes('--real'))
    console.log(`Real roster: ${(await seedReal(db, chapterId)).members} members.`);
  console.log(
    `Seeded chapter ${chapterId} (${opts.chapterDomain})${withFixtures ? ' with test fixtures' : ''}.`,
  );
} finally {
  await db.$client.end();
}
