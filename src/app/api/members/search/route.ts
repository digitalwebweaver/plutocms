import { NextResponse, type NextRequest } from 'next/server';
import { getDb } from '@/db';
import { isVerifiedCrawler } from '@/lib/crawlers';
import { clientIp, hit } from '@/lib/rate-limit';
import { getRedis } from '@/lib/redis';
import { getChapter } from '@/server/chapter';
import { cachedRoster } from '@/server/public-page';
import { searchMembers } from '@/server/services/directory';
import { getSetting } from '@/server/settings';

export const dynamic = 'force-dynamic';

/** Per IP per minute (NFR-SEC-012). ponytail: constant; move to settings (6A) if the LT needs to tune it. */

/** Verification result per IP + agent, cached a day (two DNS lookups otherwise). */
async function verified(ip: string, ua: string) {
  if (!/bot|google/i.test(ua)) return false;
  const key = `crawler:${ip}:${ua.slice(0, 60)}`;
  const cached = await getRedis().get(key);
  if (cached) return cached === '1';
  const ok = await isVerifiedCrawler(ip, ua);
  await getRedis().set(key, ok ? '1' : '0', 'EX', 86_400);
  return ok;
}

/** `?q=` → ids of matching public members (FR-CHAP-003). 429 past the limit; verified crawlers exempt. */
export async function GET(req: NextRequest) {
  const chapter = await getChapter();
  if (!chapter) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  const q = (req.nextUrl.searchParams.get('q') ?? '').slice(0, 80).trim();
  const ip = clientIp(req.headers);
  if (!(await verified(ip, req.headers.get('user-agent') ?? ''))) {
    const perMinute = await getSetting(getDb(), chapter.id, 'security', 'searchPerMinute');
    const l = await hit(`search:${ip}`, perMinute, 60);
    if (!l.allowed)
      return NextResponse.json(
        { error: 'Too many searches. Please wait a minute.' },
        { status: 429, headers: { 'Retry-After': String(l.retryAfterSeconds) } },
      );
  }
  const roster = await cachedRoster(chapter.id);
  const ids =
    q.length < 2
      ? roster.map((m) => m.id)
      : await searchMembers(
          getDb(),
          chapter.id,
          q,
          roster.map((m) => m.id),
        );
  return NextResponse.json({ ids }, { headers: { 'Cache-Control': 'no-store' } });
}
