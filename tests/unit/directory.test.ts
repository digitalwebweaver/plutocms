/** 5B: directory listings, "other members" and crawler verification (FR-CHAP-003…005, NFR-SEC-012). */
import { describe, expect, it } from 'vitest';
import { isVerifiedCrawler } from '../../src/lib/crawlers';
import type { RosterMember } from '../../src/server/services/chapter-home';
import { byBusiness, findListing, listings, otherMembers } from '../../src/server/services/directory';

const m = (id: number, businessName: string, category: string | null, city: string | null): RosterMember => ({
  id,
  slug: `m${id}`,
  role: null,
  tagline: null,
  refer: null,
  whatsapp: null,
  phone: null,
  name: `Person ${id}`,
  businessName,
  category,
  categorySlug: category ? category.toLowerCase().replace(/\W+/g, '-') : null,
  city,
  href: `/m${id}`,
  avatar: null,
  updatedAt: null,
});

const roster = [
  m(1, 'Zen Interiors', 'Interior Designers', 'Vadodara'),
  m(2, 'apex interiors', 'Interior Designers', 'Anand'),
  m(3, 'Bytenap', 'Technology', 'Vadodara'),
  m(4, 'No Category Co', null, 'Vadodara'),
  m(5, 'Care Clinic', 'Healthcare', null),
];

describe('listings', () => {
  it('one page per category and per category + city, members A–Z by business', () => {
    expect(listings(roster).map((l) => l.slug)).toEqual([
      'healthcare',
      'interior-designers',
      'technology',
      'interior-designers-anand',
      'interior-designers-vadodara',
      'technology-vadodara',
    ]);
    expect(findListing(roster, 'interior-designers')?.members.map((x) => x.id)).toEqual([2, 1]);
    expect(findListing(roster, 'interior-designers-vadodara')).toMatchObject({
      city: 'Vadodara',
      category: 'Interior Designers',
    });
    expect(findListing(roster, 'interior-designers-surat')).toBeNull();
    expect(findListing(roster, 'gardening')).toBeNull();
  });

  it('sorts by business name, ignoring case', () => {
    expect(byBusiness(roster).map((x) => x.businessName)).toEqual([
      'apex interiors',
      'Bytenap',
      'Care Clinic',
      'No Category Co',
      'Zen Interiors',
    ]);
  });
});

describe('otherMembers', () => {
  it('same category first, never the member itself, at most 6', () => {
    expect(otherMembers(roster, 1).map((x) => x.id)).toEqual([2, 3, 5, 4]);
    const big = Array.from({ length: 10 }, (_, i) => m(i + 10, `B${i}`, 'Technology', 'Vadodara'));
    expect(otherMembers(big, 10)).toHaveLength(6);
  });
});

describe('isVerifiedCrawler', () => {
  const dns = (rev: Record<string, string[]>, fwd: Record<string, string[]>) => ({
    reverse: async (ip: string) => rev[ip] ?? [],
    lookup: async (h: string) => (fwd[h] ?? []).map((address) => ({ address })),
  });
  const UA = 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)';

  it('accepts Googlebot whose IP resolves both ways', async () => {
    const r = dns(
      { '66.249.66.1': ['crawl-66-249-66-1.googlebot.com'] },
      { 'crawl-66-249-66-1.googlebot.com': ['66.249.66.1'] },
    );
    expect(await isVerifiedCrawler('66.249.66.1', UA, r)).toBe(true);
  });

  it('rejects a forged user agent, a wrong domain and a mismatched forward lookup', async () => {
    expect(await isVerifiedCrawler('1.2.3.4', UA, dns({}, {}))).toBe(false);
    expect(
      await isVerifiedCrawler('1.2.3.4', UA, dns({ '1.2.3.4': ['evil-googlebot.com.example.net'] }, {})),
    ).toBe(false);
    const r = dns({ '1.2.3.4': ['crawl.googlebot.com'] }, { 'crawl.googlebot.com': ['66.249.66.1'] });
    expect(await isVerifiedCrawler('1.2.3.4', UA, r)).toBe(false);
    expect(await isVerifiedCrawler('66.249.66.1', 'curl/8', r)).toBe(false);
  });
});
