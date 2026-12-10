import type { NextRequest } from 'next/server';
import { getDb } from '@/db';
import { getChapter } from '@/server/chapter';
import { publishedPage, shareImage } from '@/server/services/share';

export const dynamic = 'force-dynamic';

/** FR-APP-013: share image, `?size=square` (1080×1080) or `?size=story` (1080×1920). */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const chapter = await getChapter();
  const d = chapter ? await publishedPage(getDb(), Number((await params).id) || 0, chapter.id) : null;
  if (!d) return new Response('Not found', { status: 404 });
  const size = req.nextUrl.searchParams.get('size') === 'story' ? 'story' : 'square';
  return new Response(new Uint8Array(await shareImage(d, size)), {
    headers: {
      'Content-Type': 'image/png',
      'Cache-Control': 'public, max-age=3600',
      'Content-Disposition': `${req.nextUrl.searchParams.has('download') ? 'attachment' : 'inline'}; filename="${d.slug ?? `member-${d.memberId}`}-${size}.png"`,
    },
  });
}
