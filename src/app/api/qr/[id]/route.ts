import type { NextRequest } from 'next/server';
import { getDb } from '@/db';
import { getChapter } from '@/server/chapter';
import { publicMember } from '@/server/services/public-member';
import { qrPng, qrSvg, shortLink } from '@/server/services/share';

export const dynamic = 'force-dynamic';

/** FR-SITE-006: QR code (SVG or PNG) to the permanent short link /m/<id>. */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id) || 0;
  const chapter = await getChapter();
  if (!chapter || !(await publicMember(getDb(), id, chapter.id)))
    return new Response('Not found', { status: 404 });
  const png = req.nextUrl.searchParams.get('format') === 'png';
  const download = req.nextUrl.searchParams.has('download');
  const headers = {
    'Cache-Control': 'public, max-age=86400',
    'X-Content-Type-Options': 'nosniff',
    ...(download ? { 'Content-Disposition': `attachment; filename="qr-${id}.${png ? 'png' : 'svg'}"` } : {}),
  };
  return png
    ? new Response(new Uint8Array(await qrPng(shortLink(id))), {
        headers: { ...headers, 'Content-Type': 'image/png' },
      })
    : new Response(await qrSvg(shortLink(id)), { headers: { ...headers, 'Content-Type': 'image/svg+xml' } });
}
