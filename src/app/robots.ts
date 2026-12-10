import type { MetadataRoute } from 'next';
import { getDb } from '@/db';
import { getChapter } from '@/server/chapter';
import { robotsRules } from '@/server/services/crawl';
import { publicOrigin } from '@/server/services/share';
import { getSetting } from '@/server/settings';

export const dynamic = 'force-dynamic';

/** FR-SEO-011/014: private areas closed; AI crawlers allowed unless Settings → SEO blocks them. */
export default async function robots(): Promise<MetadataRoute.Robots> {
  const chapter = await getChapter();
  const allowAi = chapter ? await getSetting(getDb(), chapter.id, 'seo', 'allowAiCrawlers') : true;
  return robotsRules(publicOrigin(), allowAi);
}
