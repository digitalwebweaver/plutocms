/** 6B: titles/descriptions from patterns, factual summary, JSON-LD builders (FR-SEO-002/005/006/009). */
import { describe, expect, it } from 'vitest';
import { settingDefaults } from '../../src/server/settings/defaults';
import {
  businessType,
  homeJsonLd,
  jsonForScript,
  meetingSchedule,
  memberJsonLd,
  nextWeekday,
  type MemberLd,
} from '../../src/server/seo/jsonld';
import { autoSummary, memberSeo, type MemberSeoInput } from '../../src/server/seo/member';
import { clip, fillPattern, fitTitle } from '../../src/server/seo/meta';

const { titlePattern, descriptionPattern } = settingDefaults.seo;

const base: MemberSeoInput = {
  name: 'Meghna Shah',
  businessName: 'Cherish Events by Meghna',
  category: 'Event Planner (Social & Corporate)',
  city: 'Vadodara',
  designation: null,
  tagline: null,
  aboutBusiness: null,
  foundedYear: 2015,
  yearsExperience: null,
  serviceAreas: ['Vadodara', 'Anand'],
  memberSince: 2023,
  meet: {},
  chapter: { name: 'LVB Pluto' },
};

describe('titles and descriptions', () => {
  it('fills the pattern and drops a part whose placeholder is empty', () => {
    expect(
      fillPattern(titlePattern, {
        business: 'Pixelbird',
        category: 'Technology',
        city: 'Vadodara',
        chapter: 'LVB Pluto',
      }),
    ).toBe('Pixelbird — Technology in Vadodara | LVB Pluto');
    expect(
      fillPattern(titlePattern, {
        business: 'Pixelbird',
        category: '',
        city: 'Vadodara',
        chapter: 'LVB Pluto',
      }),
    ).toBe('Pixelbird | LVB Pluto');
  });

  it('titles stay ≤ 60 characters with long names: trailing parts go first, then a clean cut', () => {
    const long = fitTitle(titlePattern, {
      business: 'Cherish Events by Meghna',
      category: 'Event Planner (Social & Corporate)',
      city: 'Vadodara',
      chapter: 'LVB Pluto',
    });
    expect(long.length).toBeLessThanOrEqual(60);
    expect(long.startsWith('Cherish Events by Meghna')).toBe(true);
    const huge = fitTitle(titlePattern, {
      business: 'A'.repeat(20) + ' Very Long Business Name Private Limited Company Of Gujarat',
      chapter: 'LVB Pluto',
    });
    expect(huge.length).toBeLessThanOrEqual(60);
    expect(huge.endsWith('…')).toBe(true);
  });

  it('descriptions stay ≤ 160 characters and end at a word', () => {
    const out = clip('word '.repeat(60), 160);
    expect(out.length).toBeLessThanOrEqual(160);
    expect(out).toMatch(/word…$/);
  });

  it('member: own wording wins; otherwise pattern (+ summary when the pattern is thin)', () => {
    const auto = memberSeo(
      base,
      { seoTitle: null, seoDescription: null, summary: null },
      { title: titlePattern, description: descriptionPattern },
    );
    expect(auto.title.length).toBeLessThanOrEqual(60);
    expect(auto.description.length).toBeLessThanOrEqual(160);
    expect(auto.description).toContain('Cherish Events by Meghna');
    expect(auto.description).not.toContain(': .'); // no tagline → its part is dropped cleanly
    const own = memberSeo(
      base,
      { seoTitle: 'Weddings in Vadodara', seoDescription: 'We plan weddings.', summary: 'Hello.' },
      { title: titlePattern, description: descriptionPattern },
    );
    expect(own).toEqual({
      title: 'Weddings in Vadodara',
      description: 'We plan weddings.',
      summary: 'Hello.',
    });
  });

  it('automatic summary: who, what, where, since when', () => {
    expect(autoSummary(base)).toBe(
      'Meghna Shah runs Cherish Events by Meghna, an Event Planner (Social & Corporate) business in Vadodara. Founded in 2015. Serves Vadodara, Anand. Member of LVB Pluto since 2023.',
    );
  });
});

const ld: MemberLd = {
  url: 'https://lvbpluto.com/cherish-events',
  origin: 'https://lvbpluto.com',
  name: 'Meghna Shah',
  businessName: 'Cherish Events',
  category: 'Event Planner',
  categoryUrl: 'https://lvbpluto.com/members/event-planner',
  city: 'Vadodara',
  designation: 'Founder',
  summary: 'Meghna Shah runs Cherish Events.',
  description: 'Events in Vadodara.',
  avatar: 'https://lvbpluto.com/media/a.webp',
  logo: null,
  cover: null,
  phones: [{ number: '+919824012345' }],
  email: null,
  address: null,
  hours: [
    { day: 1, open: '10:00', close: '19:00' },
    { day: 0, open: '00:00', close: '00:00', closed: true },
  ],
  serviceAreas: [],
  languages: ['Gujarati'],
  foundedYear: 2015,
  social: [{ url: 'https://instagram.com/cherish' }],
  services: [{ title: 'Weddings', description: '<p>Full planning</p>', priceText: 'From ₹50,000' }],
  faq: [{ question: 'Do you travel?', answer: 'Yes, across Gujarat.' }],
  testimonials: [{ authorName: 'Riya', quote: 'Lovely </script> work', rating: 5 }],
  roles: ['Visitor Host Lead'],
  chapterName: 'LVB Pluto',
  updatedAt: new Date('2026-12-09T10:00:00Z'),
};

describe('member JSON-LD', () => {
  const nodes = memberJsonLd(ld)['@graph'] as unknown as Record<string, unknown>[];
  const byType = (t: string) => nodes.find((n) => n['@type'] === t);

  it('business, person with chapter role, organisation, page with breadcrumbs and date, FAQ', () => {
    expect(nodes.map((n) => n['@type'])).toEqual([
      'ProfessionalService',
      'Person',
      'Organization',
      'WebPage',
      'FAQPage',
    ]);
    const biz = nodes[0] as Record<string, unknown>;
    expect(biz).toMatchObject({ name: 'Cherish Events', telephone: '+919824012345', areaServed: 'Vadodara' });
    expect(biz.openingHoursSpecification).toEqual([
      { '@type': 'OpeningHoursSpecification', dayOfWeek: 'Monday', opens: '10:00', closes: '19:00' },
    ]);
    expect(biz.aggregateRating).toMatchObject({ ratingValue: 5, reviewCount: 1 });
    expect(byType('Person')?.memberOf).toEqual([
      {
        '@type': 'OrganizationRole',
        roleName: 'Visitor Host Lead',
        memberOf: { '@id': 'https://lvbpluto.com/#organization' },
      },
    ]);
    const page = byType('WebPage') as { dateModified: string; breadcrumb: { itemListElement: unknown[] } };
    expect(page.dateModified).toBe('2026-12-09T10:00:00.000Z');
    expect(page.breadcrumb.itemListElement).toHaveLength(4);
  });

  it('no email or address when the page shows none; script-safe output', () => {
    const json = JSON.stringify(nodes);
    expect(json).not.toContain('"email"');
    expect(json).not.toContain('PostalAddress');
    expect(jsonForScript(memberJsonLd(ld))).not.toContain('</script>');
    expect(JSON.parse(jsonForScript(memberJsonLd(ld)))).toEqual(memberJsonLd(ld)); // still valid JSON
  });

  it('maps categories to the most specific subtype', () => {
    expect(businessType('Chartered Accountant')).toBe('AccountingService');
    expect(businessType('Aluminium System Windows & Partitions')).toBe('HomeAndConstructionBusiness');
    expect(businessType('Pharmacy')).toBe('MedicalBusiness');
    expect(businessType('Craftnest')).toBe('LocalBusiness');
    expect(businessType(null)).toBe('LocalBusiness');
  });
});

describe('home JSON-LD', () => {
  it('fortnightly Wednesday 7:30 AM meeting → recurring Event with the next date; dated events too', () => {
    expect(meetingSchedule('Alternate Wednesdays', '7:30 AM')).toEqual({
      weekday: 'Wednesday',
      repeatFrequency: 'P2W',
      startTime: '07:30',
    });
    expect(meetingSchedule('Every Thursday', '6:15 pm')).toEqual({
      weekday: 'Thursday',
      repeatFrequency: 'P1W',
      startTime: '18:15',
    });
    expect(meetingSchedule('Every 15 days', null)).toBeNull();
    expect(nextWeekday('Wednesday', '2026-12-09')).toBe('2026-12-09'); // a Wednesday
    expect(nextWeekday('Monday', '2026-12-09')).toBe('2026-12-14');
    const nodes = homeJsonLd({
      origin: 'https://lvbpluto.com',
      name: 'LVB Pluto',
      description: 'd',
      logo: 'https://lvbpluto.com/brand/logo.png',
      venue: 'Hotel Grand',
      meetingDay: 'Alternate Wednesdays',
      meetingTime: '7:30 AM',
      today: '2026-12-09',
      sameAs: [],
      members: [
        { name: 'Meghna Shah', businessName: 'Cherish Events', url: 'https://lvbpluto.com/cherish-events' },
      ],
      events: [
        { title: 'Biz Sports 3', date: '23 Mar 2026' },
        { title: 'No date', date: 'soon' },
      ],
    })['@graph'] as unknown as Record<string, unknown>[];
    expect(nodes.map((n) => n['@type'])).toEqual(['WebSite', 'Organization', 'Event', 'Event']);
    expect(nodes[2]).toMatchObject({
      startDate: '2026-12-09T07:30:00+05:30',
      eventSchedule: { repeatFrequency: 'P2W' },
    });
    expect(nodes[3]).toMatchObject({ name: 'Biz Sports 3', startDate: '2026-03-23' });
    expect((nodes[1] as { member: unknown[] }).member).toHaveLength(1);
  });
});

describe('tagline in the snippet', () => {
  it('a tagline repeating the business name is left out', () => {
    const p = { title: titlePattern, description: descriptionPattern };
    const none = { seoTitle: null, seoDescription: null, summary: null };
    const rep = memberSeo(
      { ...base, businessName: 'Bytenap Networks', tagline: 'Bytenap Networks, Vadodara' },
      none,
      p,
    );
    expect(rep.description.match(/Bytenap Networks/g)).toHaveLength(1);
    const good = memberSeo({ ...base, tagline: 'Weddings that feel like you.' }, none, p);
    expect(good.description).toContain('Weddings that feel like you');
  });
});
