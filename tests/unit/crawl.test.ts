/** 6C: sitemap entries, robots rules, llms.txt (FR-SEO-011/013/014). */
import { describe, expect, it } from 'vitest';
import type { RosterMember } from '../../src/server/services/chapter-home';
import {
  AI_CRAWLERS,
  llmsText,
  PRIVATE_PATHS,
  robotsRules,
  sitemapEntries,
} from '../../src/server/services/crawl';

const O = 'https://lvbpluto.com';
const m = (id: number, extra: Partial<RosterMember> = {}): RosterMember => ({
  id,
  slug: `biz-${id}`,
  name: `Person ${id}`,
  businessName: `Biz ${id}`,
  category: 'Technology',
  categorySlug: 'technology',
  city: 'Vadodara',
  role: null,
  tagline: null,
  refer: null,
  whatsapp: null,
  phone: null,
  href: `/biz-${id}`,
  avatar: null,
  updatedAt: null,
  ...extra,
});

describe('sitemap', () => {
  it('static pages, category pages, member pages with lastmod (dates may arrive as strings) and photos', () => {
    const roster = [
      m(1, { updatedAt: '2026-12-01T10:00:00.000Z' as unknown as Date }),
      m(2, {
        updatedAt: new Date('2026-12-05T10:00:00Z'),
        avatar: { alt: 'a', url: '/media/a.webp', srcSet: '' } as RosterMember['avatar'],
      }),
    ];
    const e = sitemapEntries(O, roster);
    const urls = e.map((x) => x.url);
    expect(urls).toEqual(
      expect.arrayContaining([
        `${O}/`,
        `${O}/chapter-members`,
        `${O}/chapter-members/technology`,
        `${O}/biz-1`,
        `${O}/biz-2`,
      ]),
    );
    expect(e.find((x) => x.url === `${O}/biz-1`)?.lastModified?.toISOString()).toBe(
      '2026-12-01T10:00:00.000Z',
    );
    expect(e.find((x) => x.url === `${O}/biz-2`)?.images).toEqual([`${O}/media/a.webp`]);
    expect(e.find((x) => x.url === `${O}/chapter-members`)?.lastModified?.toISOString()).toBe(
      '2026-12-05T10:00:00.000Z',
    );
  });
});

describe('robots', () => {
  it('private areas closed; AI crawlers blocked only when switched off', () => {
    expect(PRIVATE_PATHS).toEqual(expect.arrayContaining(['/app', '/lt', '/admin', '/api', '/invite']));
    const open = robotsRules(O, true);
    expect(open.rules).toHaveLength(1);
    expect(open.sitemap).toBe(`${O}/sitemap.xml`);
    const closed = robotsRules(O, false);
    expect(closed.rules[1]).toEqual({ userAgent: AI_CRAWLERS, disallow: '/' });
    expect(AI_CRAWLERS).toContain('GPTBot');
  });
});

describe('llms.txt', () => {
  it('chapter summary, links, one line per member', () => {
    const t = llmsText(
      O,
      { name: 'LVB Pluto', meetingDay: 'Alternate Wednesdays', meetingTime: '7:30 AM', venue: null },
      [m(1, { tagline: 'Office networks that just work' }), m(2)],
    );
    expect(t.startsWith('# LVB Pluto\n')).toBe(true);
    expect(t).toContain('Meetings: Alternate Wednesdays, 7:30 AM.');
    expect(t).toContain(`- [Biz 1 — Person 1](${O}/biz-1): Office networks that just work`);
    expect(t).toContain(`- [Biz 2 — Person 2](${O}/biz-2): Technology in Vadodara`);
  });
});
