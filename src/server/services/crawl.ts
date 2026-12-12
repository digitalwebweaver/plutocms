import type { RosterMember } from './chapter-home';
import { listings } from './directory';

/**
 * Crawl files (FR-SEO-011/013/014, 6C). Everything is built from the public roster — the same list as the
 * directory — so a suspended, hidden or unpublished member drops out of sitemap and llms.txt with it.
 */

/** Public pages that aren't member pages. */
const STATIC_PAGES = [
  '/',
  '/about-us',
  '/leadership-team',
  '/chapter-members',
  '/events',
  '/gallery',
  '/contact-us',
  '/visit',
  '/join',
];

export type SitemapEntry = { url: string; lastModified?: Date; images?: string[]; priority?: number };

export function sitemapEntries(origin: string, roster: RosterMember[]): SitemapEntry[] {
  // The roster comes from the data cache as JSON: dates arrive as strings.
  const when = (m: RosterMember) => (m.updatedAt ? new Date(m.updatedAt) : undefined);
  const newest = roster.reduce<Date | undefined>((a, m) => {
    const t = when(m);
    return t && (!a || t > a) ? t : a;
  }, undefined);
  return [
    ...STATIC_PAGES.map((p) => ({
      url: `${origin}${p === '/' ? '/' : p}`,
      // Home and the directory list members: they change when any member page does.
      lastModified: p === '/' || p === '/chapter-members' ? newest : undefined,
      priority: p === '/' ? 1 : 0.6,
    })),
    ...listings(roster).map((l) => ({
      url: `${origin}/chapter-members/${l.slug}`,
      lastModified: newest,
      priority: 0.5,
    })),
    ...roster.map((m) => ({
      url: `${origin}${m.href}`,
      lastModified: when(m),
      images: m.avatar ? [new URL(m.avatar.url, origin).toString()] : undefined,
      priority: 0.8,
    })),
  ];
}

/** robots.txt (FR-SEO-011/014): public pages open; private areas closed; AI crawlers per Settings → SEO. */
export const AI_CRAWLERS = ['GPTBot', 'ClaudeBot', 'PerplexityBot', 'Google-Extended'];
export const PRIVATE_PATHS = [
  '/app',
  '/lt',
  '/admin',
  '/api',
  '/invite',
  '/login',
  '/preview',
  '/forgot-password',
  '/reset-password',
  '/consent',
];

export function robotsRules(origin: string, allowAi: boolean) {
  return {
    rules: [
      { userAgent: '*', allow: '/', disallow: PRIVATE_PATHS },
      ...(allowAi ? [] : [{ userAgent: AI_CRAWLERS, disallow: '/' }]),
    ],
    sitemap: `${origin}/sitemap.xml`,
    host: origin,
  };
}

/** llms.txt (FR-SEO-013): the chapter in one paragraph, then every published member page with one line. */
export function llmsText(
  origin: string,
  chapter: { name: string; meetingDay: string | null; meetingTime: string | null; venue: string | null },
  roster: RosterMember[],
) {
  const meets = chapter.meetingDay
    ? ` Meetings: ${chapter.meetingDay}${chapter.meetingTime ? `, ${chapter.meetingTime}` : ''}${chapter.venue ? `, ${chapter.venue}` : ''}.`
    : '';
  const one = (m: RosterMember) =>
    [m.tagline, m.category && `${m.category} in ${m.city || 'Vadodara'}`].filter(Boolean)[0] ??
    `Member business in ${m.city || 'Vadodara'}`;
  return [
    `# ${chapter.name}`,
    '',
    `> ${chapter.name} is a business networking chapter of LVB India in Vadodara, Gujarat. Each member has a page with what they do, how to reach them and who they want to meet.${meets}`,
    '',
    '## Chapter',
    '',
    `- [Home](${origin}/): about the chapter, leadership and how to visit`,
    `- [Member directory](${origin}/chapter-members): every member by business and category`,
    `- [Plan a visit](${origin}/visit): attend a meeting as a guest`,
    '',
    '## Members',
    '',
    ...roster.map(
      (m) => `- [${m.businessName} — ${m.name}](${origin}${m.href}): ${one(m).replace(/\s+/g, ' ').trim()}`,
    ),
    '',
  ].join('\n');
}
