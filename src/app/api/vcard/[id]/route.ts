import { getDb } from '@/db';
import { getChapter } from '@/server/chapter';
import { publishedPage, vcardFor } from '@/server/services/share';

export const dynamic = 'force-dynamic';

/** FR-SITE-005: "Save contact" → vCard 3.0 of the published page. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const chapter = await getChapter();
  const d = chapter ? await publishedPage(getDb(), Number((await params).id) || 0, chapter.id) : null;
  if (!d) return new Response('Not found', { status: 404 });
  const name = (d.slug ?? `member-${d.memberId}`).replace(/[^a-z0-9-]/g, '');
  return new Response(await vcardFor(d), {
    headers: {
      'Content-Type': 'text/vcard; charset=utf-8',
      'Content-Disposition': `attachment; filename="${name}.vcf"`,
      'Cache-Control': 'public, max-age=300',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
