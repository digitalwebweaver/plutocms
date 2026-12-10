import { randomUUID } from 'node:crypto';
import { eq, getTableName, is, sql } from 'drizzle-orm';
import { MySqlTable } from 'drizzle-orm/mysql-core';
import { afterAll, describe, expect, inject, it } from 'vitest';
import { createDb } from '../../src/db';
import * as schema from '../../src/db/schema';
import { seedBase, seedTest } from '../../src/db/seed';
import { fixtureUsers } from '../fixtures/users';

const db = createDb(inject('dbUrl'));
afterAll(() => db.$client.end());

const opts = {
  chapterDomain: 'test.lvbpluto.local',
  superAdminEmail: 'owner@test.local',
  authSecret: process.env.BETTER_AUTH_SECRET,
};
const tableNames = Object.values(schema)
  .flatMap((v) => (is(v, MySqlTable) ? [getTableName(v)] : []))
  .sort();

async function rows<T>(query: ReturnType<typeof sql>) {
  const [result] = await db.execute(query);
  return result as unknown as T[];
}

describe('migrations (0C)', () => {
  it('create every table in the schema, and only those', async () => {
    const found = await rows<{ name: string }>(
      sql`SELECT TABLE_NAME AS name FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME <> '__drizzle_migrations' ORDER BY TABLE_NAME`,
    );
    expect(found.map((r) => r.name).sort()).toEqual(tableNames);
    expect(tableNames).toHaveLength(33); // 32 + user_notifications (4D)
  });

  it('members is utf8mb4 with a unique (chapter_id, slug) index', async () => {
    const [row] = await rows<{ 'Create Table': string }>(sql`SHOW CREATE TABLE members`);
    const ddl = row?.['Create Table'] ?? '';
    expect(ddl).toContain('utf8mb4');
    expect(ddl).toMatch(/UNIQUE KEY `members_chapter_slug_uq` \(`chapter_id`,`slug`\)/);
  });
});

describe('MariaDB / MySQL compatibility (plan/02)', () => {
  it('stores and reads Gujarati, Hindi and emoji unchanged', async () => {
    const text = 'વડોદરા · मिलेंगे सबके हाथ · 🙏';
    await db.insert(schema.chapters).values({ name: text, domain: `utf8-${randomUUID()}` });
    const [back] = await db.select().from(schema.chapters).where(eq(schema.chapters.name, text));
    expect(back?.name).toBe(text);
  });

  it('round-trips JSON columns as objects, not strings', async () => {
    const { chapterId } = await seedBase(db, opts);
    const value = { days: [30, 7, 0], nested: { city: 'વડોદરા' }, on: true };
    await db.insert(schema.settings).values({ chapterId, group: 'test', key: `json-${randomUUID()}`, value });
    const [back] = await db
      .select({ value: schema.settings.value })
      .from(schema.settings)
      .where(eq(schema.settings.group, 'test'));
    expect(back?.value).toEqual(value);
  });

  it('returns DATE columns as YYYY-MM-DD strings (no time zone shift)', async () => {
    const { chapterId } = await seedBase(db, opts);
    const userId = randomUUID();
    await db
      .insert(schema.users)
      .values({ id: userId, chapterId, name: 'Date Test', email: `${userId}@test.local` });
    await db.insert(schema.members).values({
      chapterId,
      userId,
      businessName: 'Date Test Co',
      registeredOn: '2026-01-01',
      expiresOn: '2026-12-31',
    });
    const [m] = await db.select().from(schema.members).where(eq(schema.members.userId, userId));
    expect(m?.registeredOn).toBe('2026-01-01');
    expect(m?.expiresOn).toBe('2026-12-31');
  });
});

describe('seed', () => {
  const countAll = async () =>
    Object.fromEntries(
      await Promise.all(
        tableNames.map(async (t) => {
          const [r] = await rows<{ n: number }>(sql`SELECT COUNT(*) AS n FROM ${sql.identifier(t)}`);
          return [t, Number(r?.n)] as const;
        }),
      ),
    );

  it('is idempotent: running twice creates no duplicates', async () => {
    await seedTest(db, opts, fixtureUsers);
    const first = await countAll();
    await seedTest(db, opts, fixtureUsers);
    await seedBase(db, opts);
    expect(await countAll()).toEqual(first);
  });

  it('seeds defaults and the test roster', async () => {
    const { chapterId } = await seedBase(db, opts);
    const teams = await db
      .select()
      .from(schema.chapterTeams)
      .where(eq(schema.chapterTeams.chapterId, chapterId));
    expect(teams.map((t) => t.name)).toContain('Visitor Host');
    expect(teams).toHaveLength(8);
    const [gallery] = await db
      .select({ value: schema.settings.value })
      .from(schema.settings)
      .where(sql`${schema.settings.chapterId} = ${chapterId} AND ${schema.settings.key} = 'galleryLimit'`);
    expect(gallery?.value).toBe(30);
    const terms = await db.select().from(schema.ltTerms).where(eq(schema.ltTerms.chapterId, chapterId));
    expect(terms.map((t) => t.role).sort()).toEqual([
      'president',
      'secretary',
      'treasurer',
      'vice_president',
    ]);
    const suspended = await db
      .select()
      .from(schema.members)
      .where(sql`${schema.members.chapterId} = ${chapterId} AND ${schema.members.status} = 'suspended'`);
    expect(suspended).toHaveLength(1);
  });
});
