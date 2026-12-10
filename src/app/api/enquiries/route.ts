import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { getDb } from '@/db';
import { clientIp } from '@/lib/rate-limit';
import { getChapter } from '@/server/chapter';
import { submitEnquiry } from '@/server/services/enquiries';

export const dynamic = 'force-dynamic';

/**
 * Enquiry form endpoint (FR-NOTIF-001). 201 for sent (also for silently dropped spam and folded duplicates,
 * so bots learn nothing), 429 when the network sent too many, 400 for invalid fields.
 */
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
    const res = await submitEnquiry(getDb(), body, {
      ip: clientIp(req.headers),
      chapterId: chapter.id,
      sourceUrl: req.headers.get('referer'),
    });
    if (res.status === 'limited')
      return NextResponse.json(
        { error: 'Too many enquiries from your network. Please try again in a while, or call instead.' },
        { status: 429, headers: { 'Retry-After': String(res.retryAfterSeconds) } },
      );
    if (res.status === 'unavailable')
      return NextResponse.json({ error: 'This page isn’t taking enquiries.' }, { status: 404 });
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
