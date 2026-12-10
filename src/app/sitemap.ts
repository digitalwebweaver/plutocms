import type { MetadataRoute } from 'next';
import { getChapter } from '@/server/chapter';
import { cachedRoster } from '@/server/public-page';
import { sitemapEntries } from '@/server/services/crawl';
import { publicOrigin } from '@/server/services/share';

// The chapter comes from the request host; the roster is cached and dropped on every change (tag `directory`).
export const dynamic = 'force-dynamic';

/** FR-SEO-011: public pages, category pages and every visible member page, with lastmod and photo. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const chapter = await getChapter();
  return chapter ? sitemapEntries(publicOrigin(), await cachedRoster(chapter.id)) : [];
}
