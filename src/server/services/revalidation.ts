import { createHmac, timingSafeEqual } from 'node:crypto';
import { inArray } from 'drizzle-orm';
import type { Db } from '@/db';
import { members } from '@/db/schema';
import { getQueue } from '@/jobs/queues';
import { getEnv } from '@/lib/env';
import { publicRoster } from './chapter-home';
import { publicOrigin } from './share';

/**
 * Keeping public pages fresh (FR-SEO-010, 6C). Changes made in the web app refresh the cached pages at once
 * (src/server/refresh.ts) and queue a `revalidate` job; the worker then tells search engines (IndexNow).
 * Changes the worker makes itself (the daily job hiding pages) ask the web app to refresh through
 * /api/internal/revalidate. Cloudflare purge joins this job in Phase 8.
 */
export type RevalidateJob = {
  /** Cache tags to drop (member-<id>, member-pages, directory, chapter-home). */
  tags: string[];
  /** Members whose address changed or whose page changed: their URLs go to IndexNow. */
  memberIds?: number[];
  /** Every published page changed (a display setting): all their URLs go to IndexNow. */
  allMembersOfChapter?: number;
  /** True when the web app already dropped the tags itself. */
  inline: boolean;
};

export async function queueRevalidate(job: RevalidateJob) {
  await getQueue('revalidate').add('refresh', job, { removeOnComplete: { age: 86_400 } });
}

/** Shared secret for the internal revalidate endpoint (derived, so there's no extra env var). */
export const revalidateToken = () =>
  createHmac('sha256', getEnv().BETTER_AUTH_SECRET).update('internal-revalidate').digest('hex');
export const tokenMatches = (given: string | null) => {
  const want = Buffer.from(revalidateToken());
  const got = Buffer.from(given ?? '');
  return got.length === want.length && timingSafeEqual(got, want);
};

/** IndexNow (Bing, Yandex, Seznam…): one POST with every changed URL. Skipped while no key is set. */
export async function submitIndexNow(urls: string[], fetchImpl: typeof fetch = fetch) {
  const env = getEnv();
  if (!env.INDEXNOW_KEY || !urls.length) return { sent: 0 };
  const origin = publicOrigin();
  const res = await fetchImpl(env.INDEXNOW_ENDPOINT ?? 'https://api.indexnow.org/indexnow', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify({
      host: new URL(origin).host,
      key: env.INDEXNOW_KEY,
      keyLocation: `${origin}/indexnow-key.txt`,
      urlList: [...new Set(urls)].slice(0, 10_000),
    }),
  });
  // 200 OK and 202 Accepted are both success; anything else is retried by the queue.
  if (!res.ok) throw new Error(`IndexNow answered ${res.status}`);
  return { sent: urls.length };
}

/** The worker's side of a `revalidate` job. */
export async function runRevalidate(db: Db, job: RevalidateJob, fetchImpl: typeof fetch = fetch) {
  const origin = publicOrigin();
  if (!job.inline) {
    const res = await fetchImpl(`${origin}/api/internal/revalidate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-revalidate-token': revalidateToken() },
      body: JSON.stringify({ tags: job.tags }),
    });
    if (!res.ok) throw new Error(`Revalidate endpoint answered ${res.status}`);
  }
  const urls: string[] = [];
  if (job.memberIds?.length) {
    const rows = await db
      .select({ id: members.id, slug: members.slug })
      .from(members)
      .where(inArray(members.id, job.memberIds));
    // Pages that went away are sent too: search engines then re-check and drop them.
    urls.push(...rows.map((r) => `${origin}/${r.slug ?? `m/${r.id}`}`));
  }
  if (job.allMembersOfChapter)
    urls.push(...(await publicRoster(db, job.allMembersOfChapter)).map((m) => `${origin}${m.href}`));
  if (urls.length || job.tags.includes('directory')) urls.push(`${origin}/chapter-members`, `${origin}/`);
  return submitIndexNow(urls, fetchImpl);
}
