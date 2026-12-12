/** 6C acceptance: revalidate job (internal endpoint + IndexNow), hidden members leave the crawl files. */
import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import { createDb } from '../../src/db';
import { members, users } from '../../src/db/schema';
import { seedBase } from '../../src/db/seed';
import { closeQueues } from '../../src/jobs/queues';
import { publicRoster } from '../../src/server/services/chapter-home';
import { llmsText, sitemapEntries } from '../../src/server/services/crawl';
import { insertMember } from '../../src/server/services/members';
import { revalidateToken, runRevalidate, tokenMatches } from '../../src/server/services/revalidation';

// Before anything reads the environment (getEnv caches it).
process.env.INDEXNOW_KEY = 'test-indexnow-key-123';
process.env.INDEXNOW_ENDPOINT = 'https://indexnow.test/indexnow';

const db = createDb(inject('dbUrl'));
let chapterId = 0;
const O = (process.env.BETTER_AUTH_URL ?? 'http://localhost:3005').replace(/\/$/, '');

async function published(slug: string) {
  const { userId, memberId } = await insertMember(db, {
    chapterId,
    name: `Crawl ${randomUUID().slice(0, 4)}`,
    email: `crawl-${randomUUID()}@test.local`,
    businessName: `Crawl ${slug}`,
  });
  await db.update(users).set({ status: 'active' }).where(eq(users.id, userId));
  await db
    .update(members)
    .set({ slug, status: 'active', publishedAt: new Date() })
    .where(eq(members.id, memberId));
  return memberId;
}

/** A fetch stand-in that records every call. */
function recorder(status = 200) {
  const calls: { url: string; headers: Record<string, string>; body: unknown }[] = [];
  const f = (async (url: string, init?: RequestInit) => {
    calls.push({
      url,
      headers: init?.headers as Record<string, string>,
      body: JSON.parse(String(init?.body)),
    });
    return new Response('{}', { status });
  }) as unknown as typeof fetch;
  return { f, calls };
}

beforeAll(async () => {
  ({ chapterId } = await seedBase(db, {
    chapterDomain: `crawl-${randomUUID().slice(0, 6)}.lvbpluto.local`,
    superAdminEmail: `owner-crawl-${randomUUID().slice(0, 4)}@test.local`,
  }));
});
afterAll(async () => {
  await closeQueues();
  await db.$client.end();
});

describe('revalidate job', () => {
  it('worker-made change: asks the web app (with the token) to drop tags, then sends URLs to IndexNow', async () => {
    const id = await published(`crawl-a-${randomUUID().slice(0, 4)}`);
    const { f, calls } = recorder();
    const res = await runRevalidate(db, { tags: ['directory'], memberIds: [id], inline: false }, f);
    expect(calls[0]?.url).toBe(`${O}/api/internal/revalidate`);
    expect(calls[0]?.headers['x-revalidate-token']).toBe(revalidateToken());
    expect(calls[0]?.body).toEqual({ tags: ['directory'] });
    expect(calls[1]?.url).toBe('https://indexnow.test/indexnow');
    const body = calls[1]?.body as { host: string; key: string; keyLocation: string; urlList: string[] };
    expect(body.key).toBe('test-indexnow-key-123');
    expect(body.keyLocation).toBe(`${O}/indexnow-key.txt`);
    expect(body.urlList).toEqual(expect.arrayContaining([`${O}/chapter-members`, `${O}/`]));
    expect(body.urlList.some((u) => u.startsWith(`${O}/crawl-a-`))).toBe(true);
    expect(res.sent).toBeGreaterThan(0);
  });

  it('web-made change (already refreshed): IndexNow only; a failing endpoint throws so the queue retries', async () => {
    const { f, calls } = recorder();
    await runRevalidate(db, { tags: ['directory'], inline: true }, f);
    expect(calls.map((c) => c.url)).toEqual(['https://indexnow.test/indexnow']);
    const bad = recorder(500);
    await expect(runRevalidate(db, { tags: ['directory'], inline: true }, bad.f)).rejects.toThrow(
      'IndexNow answered 500',
    );
  });

  it('the internal endpoint token must match exactly', () => {
    expect(tokenMatches(revalidateToken())).toBe(true);
    expect(tokenMatches('nope')).toBe(false);
    expect(tokenMatches(null)).toBe(false);
  });
});

describe('crawl files follow the public roster (FR-SEO-016)', () => {
  it('suspending a member removes them from the sitemap and llms.txt', async () => {
    const slug = `crawl-b-${randomUUID().slice(0, 4)}`;
    const id = await published(slug);
    const before = await publicRoster(db, chapterId);
    expect(sitemapEntries(O, before).map((e) => e.url)).toContain(`${O}/${slug}`);
    expect(
      llmsText(O, { name: 'LVB Pluto', meetingDay: null, meetingTime: null, venue: null }, before),
    ).toContain(`${O}/${slug}`);
    await db.update(members).set({ status: 'suspended' }).where(eq(members.id, id));
    const after = await publicRoster(db, chapterId);
    expect(sitemapEntries(O, after).map((e) => e.url)).not.toContain(`${O}/${slug}`);
    expect(
      llmsText(O, { name: 'LVB Pluto', meetingDay: null, meetingTime: null, venue: null }, after),
    ).not.toContain(slug);
  });
});
