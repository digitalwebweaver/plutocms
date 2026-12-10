import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { getDb } from '@/db';
import { clientIp } from '@/lib/rate-limit';
import { getChapter } from '@/server/chapter';
import { submitVisit } from '@/server/services/enquiries';

export const dynamic = 'force-dynamic';

/** "Request a seat" / "Join" (FR-CHAP-006): 201 sent (also for dropped spam), 429 too many, 400 invalid. */
export async function POST(req: NextRequest) {
  const chapter = await getChapter();
  if (!chapter) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  let body: unknown;
  try {
    body = JSON.parse((await req.text()).slice(0, 8000));
  } catch {
    return NextResponse.json({ error: 'Bad request' }, { status: 400 });
  }
  try {
    const res = await submitVisit(getDb(), body, {
      ip: clientIp(req.headers),
      chapterId: chapter.id,
      sourceUrl: req.headers.get('referer'),
    });
    if (res.status === 'limited')
      return NextResponse.json(
        { error: 'Too many requests from your network. Please try again later.' },
        { status: 429, headers: { 'Retry-After': String(res.retryAfterSeconds) } },
      );
    return NextResponse.json({ ok: true }, { status: 201 });
  } catch (e) {
    if (e instanceof z.ZodError)
      return NextResponse.json(
        {
          error: 'Please check the form.',
          fields: Object.fromEntries(e.issues.map((i) => [String(i.path[0]), i.message])),
        },
        { status: 400 },
      );
    throw e;
  }
}
