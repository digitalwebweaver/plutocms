import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import '@/styles/site.css';
import '@/styles/site-extra.css';
import { SiteChrome, TopBar } from '@/components/site/chrome';
import { SiteFooter } from '@/components/site/shell';
import { getDb } from '@/db';
import { getChapter } from '@/server/chapter';
import { chapterInfo } from '@/server/services/chapter-home';
import { getSetting } from '@/server/settings';
import { publicOrigin } from '@/server/services/share';

/**
 * Public pages: canonical and Open Graph links resolve against the site address (FR-SEO-002: absolute
 * canonical URLs); Google Search Console ownership tag from Settings → SEO (FR-SET-012).
 */
export async function generateMetadata(): Promise<Metadata> {
  const chapter = await getChapter();
  const code = chapter ? await getSetting(getDb(), chapter.id, 'seo', 'searchConsoleVerification') : '';
  return { metadataBase: new URL(`${publicOrigin()}/`), ...(code ? { verification: { google: code } } : {}) };
}

/**
 * Public chapter site (FR-CHAP-001, FR-SITE-013): the owner's template (html/) — its stylesheet scoped
 * under `.site`, its shell (top bar, header, tab bar, drawer, search, quick view, footer) on every page.
 */
export default async function PublicLayout({ children }: { children: ReactNode }) {
  const chapter = await getChapter();
  // The member list for search and quick view is fetched by the browser on first use (/api/roster, 6D).
  const info = chapter
    ? await chapterInfo(getDb(), chapter.id)
    : { name: 'LVB Pluto', meetingDay: null, meetingTime: null, venue: null };
  return (
    <div className="site no-js">
      <TopBar
        meets={
          info.meetingDay
            ? `${info.meetingDay}${info.meetingTime ? `, ${info.meetingTime}` : ''}`
            : 'Chapter meets every 15 days'
        }
      />
      <SiteChrome />
      {children}
      <SiteFooter chapter={info} />
    </div>
  );
}
