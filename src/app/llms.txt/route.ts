import { getDb } from '@/db';
import { getChapter } from '@/server/chapter';
import { cachedRoster } from '@/server/public-page';
import { llmsText } from '@/server/services/crawl';
import { publicOrigin } from '@/server/services/share';
import { getSetting } from '@/server/settings';

export const dynamic = 'force-dynamic';

/** FR-SEO-013: the chapter and every published member page, one line each (Settings → SEO switch). */
export async function GET() {
  const chapter = await getChapter();
  if (!chapter || !(await getSetting(getDb(), chapter.id, 'seo', 'llmsTxt')))
    return new Response('Not found', { status: 404 });
  const body = llmsText(publicOrigin(), chapter, await cachedRoster(chapter.id));
  return new Response(body, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=300' },
  });
}
