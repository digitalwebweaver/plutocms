import type { NextRequest } from 'next/server';
import { z } from 'zod';
import { getDb } from '@/db';
import { clientIp, hit } from '@/lib/rate-limit';
import { getChapter } from '@/server/chapter';
import { recordEvent } from '@/server/services/tracking';

export const dynamic = 'force-dynamic';

/** Beacon endpoint for page events (FR-APP-012). Always 204: tracking never breaks a page. */
export async function POST(req: NextRequest) {
  const ip = clientIp(req.headers);
  try {
    if (!(await hit(`track:${ip}`, 300, 60)).allowed) return new Response(null, { status: 204 });
    const chapter = await getChapter();
    if (!chapter) return new Response(null, { status: 204 });
    const body: unknown = JSON.parse((await req.text()).slice(0, 2000));
    await recordEvent(getDb(), body, {
      ip,
      userAgent: req.headers.get('user-agent') ?? '',
      ownHost: chapter.domain,
      chapterId: chapter.id,
    });
  } catch (e) {
    if (!(e instanceof SyntaxError || e instanceof z.ZodError))
      console.error('[track]', (e as Error).message);
  }
  return new Response(null, { status: 204 });
}
