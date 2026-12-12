import type {
  BreadcrumbList,
  Event,
  FAQPage,
  Graph,
  ItemList,
  LocalBusiness,
  Organization,
  Person,
  PostalAddress,
  Thing,
  WebPage,
} from 'schema-dts';
import { clip, plainText } from './meta';

/**
 * Structured data (FR-SEO-005/006/012/015, FR-TEAM-009). Built only from public page data (the same object
 * the page renders), so private fields — membership dates, hidden phones, a hidden email — can never appear.
 * Types come from schema-dts: a wrong property name or type fails the build.
 */

const DAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;

/** Category → most specific schema.org LocalBusiness subtype; LocalBusiness when nothing fits. */
type BusinessType =
  | 'LocalBusiness'
  | 'Hospital'
  | 'MedicalBusiness'
  | 'LegalService'
  | 'AccountingService'
  | 'InsuranceAgency'
  | 'RealEstateAgent'
  | 'FinancialService'
  | 'FoodEstablishment'
  | 'HomeAndConstructionBusiness'
  | 'TravelAgency'
  | 'HealthAndBeautyBusiness'
  | 'AutomotiveBusiness'
  | 'ProfessionalService'
  | 'Store';
const SUBTYPES: [RegExp, BusinessType][] = [
  [/hospital/i, 'Hospital'],
  [/doctor|clinic|physio|dentist|dental|medical|health|pharma|diagnos/i, 'MedicalBusiness'],
  [/lawyer|legal|advocate|notary/i, 'LegalService'],
  [/account|chartered|\bca\b|tax|audit|gst/i, 'AccountingService'],
  [/insurance/i, 'InsuranceAgency'],
  [/real estate|property|realty|realtor/i, 'RealEstateAgent'],
  [/bank|financ|wealth|invest|loan|mutual fund/i, 'FinancialService'],
  [/restaurant|caf[eé]|cater|food|bakery|sweet/i, 'FoodEstablishment'],
  [
    /interior|architect|construct|builder|civil|plumb|electric|window|door|furniture|aluminium/i,
    'HomeAndConstructionBusiness',
  ],
  [/travel|tour/i, 'TravelAgency'],
  [/salon|beauty|spa|cosmetic/i, 'HealthAndBeautyBusiness'],
  [/auto|\bcar\b|vehicle|motor/i, 'AutomotiveBusiness'],
  [/event|wedding|party/i, 'ProfessionalService'],
  [/store|shop|retail|textile|jewel|garment|boutique/i, 'Store'],
];
export const businessType = (category: string | null): BusinessType =>
  SUBTYPES.find(([re]) => category && re.test(category))?.[1] ?? 'LocalBusiness';

const BS = String.fromCharCode(92); // a backslash, spelled out so no tool rewrites the escape
/** Safe inside <script>: "<" can't close the tag, U+2028/9 can't break old parsers. */
export const jsonForScript = (data: unknown) =>
  JSON.stringify(data)
    .replaceAll('<', `${BS}u003c`)
    .replaceAll(String.fromCharCode(0x2028), `${BS}u2028`)
    .replaceAll(String.fromCharCode(0x2029), `${BS}u2029`);

const graph = (nodes: Thing[]): Graph => ({ '@context': 'https://schema.org', '@graph': nodes });

export function breadcrumbs(items: { name: string; url: string }[]): BreadcrumbList {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: items.map((it, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: it.name,
      item: it.url,
    })),
  };
}

export const chapterOrgId = (origin: string) => `${origin}/#organization`;

/* ── Member page ──────────────────────────────────────────────────────────────────────────── */

export type MemberLd = {
  url: string;
  origin: string;
  name: string;
  businessName: string;
  category: string | null;
  categoryUrl: string | null;
  city: string | null;
  designation: string | null;
  summary: string;
  description: string;
  avatar: string | null;
  logo: string | null;
  cover: string | null;
  phones: { number: string }[];
  email: string | null;
  address: {
    line1?: string | null;
    line2?: string | null;
    area?: string | null;
    city?: string | null;
    state?: string | null;
    pincode?: string | null;
    mapUrl?: string | null;
  } | null;
  hours: { day: number; open: string; close: string; closed?: boolean }[];
  serviceAreas: string[];
  languages: string[];
  foundedYear: number | null;
  social: { url: string }[];
  services: { title: string; description: string | null; priceText: string | null }[];
  faq: { question: string; answer: string }[];
  testimonials: { authorName: string; quote: string; rating: number | null }[];
  roles: string[];
  chapterName: string;
  updatedAt: Date;
};

export function memberJsonLd(d: MemberLd): Graph {
  const business = `${d.url}#business`;
  const person = `${d.url}#person`;
  const org = chapterOrgId(d.origin);
  const a = d.address;
  const address: PostalAddress | undefined =
    a && (a.line1 || a.city)
      ? {
          '@type': 'PostalAddress',
          streetAddress: [a.line1, a.line2, a.area].filter(Boolean).join(', ') || undefined,
          addressLocality: a.city || d.city || undefined,
          addressRegion: a.state || undefined,
          postalCode: a.pincode || undefined,
          addressCountry: 'IN',
        }
      : undefined;
  const rated = d.testimonials.filter((t) => t.rating);
  const nodes: Thing[] = [
    {
      '@type': businessType(d.category),
      '@id': business,
      name: d.businessName,
      url: d.url,
      description: d.summary,
      image: [d.cover, d.logo, d.avatar].filter((x): x is string => !!x),
      logo: d.logo ?? undefined,
      telephone: d.phones[0]?.number,
      email: d.email ?? undefined,
      address,
      // Online-only businesses: where they work instead of an address (requirements/12 edge cases).
      areaServed: d.serviceAreas.length ? d.serviceAreas : address ? undefined : d.city || 'Vadodara',
      hasMap: a?.mapUrl || undefined,
      openingHoursSpecification: d.hours
        .filter((h) => !h.closed)
        .map((h) => ({
          '@type': 'OpeningHoursSpecification',
          dayOfWeek: DAY[h.day],
          opens: h.open,
          closes: h.close,
        })),
      sameAs: d.social.map((s) => s.url),
      foundingDate: d.foundedYear ? String(d.foundedYear) : undefined,
      knowsLanguage: d.languages.length ? d.languages : undefined,
      founder: { '@id': person },
      makesOffer: d.services.map((s) => ({
        '@type': 'Offer',
        description: s.priceText || undefined,
        itemOffered: {
          '@type': 'Service',
          name: s.title,
          description: s.description ? clip(plainText(s.description), 300) : undefined,
          provider: { '@id': business },
        },
      })),
      review: d.testimonials.map((t) => ({
        '@type': 'Review',
        author: { '@type': 'Person', name: t.authorName },
        reviewBody: t.quote,
        reviewRating: t.rating
          ? { '@type': 'Rating', ratingValue: t.rating, bestRating: 5, worstRating: 1 }
          : undefined,
      })),
      aggregateRating: rated.length
        ? {
            '@type': 'AggregateRating',
            ratingValue:
              Math.round((rated.reduce((s, t) => s + (t.rating ?? 0), 0) / rated.length) * 10) / 10,
            reviewCount: rated.length,
            bestRating: 5,
          }
        : undefined,
    } as LocalBusiness,
    {
      '@type': 'Person',
      '@id': person,
      name: d.name,
      jobTitle: d.designation ?? undefined,
      image: d.avatar ?? undefined,
      url: d.url,
      worksFor: { '@id': business },
      // FR-TEAM-009: current chapter roles as roles in the chapter organisation.
      memberOf: d.roles.length
        ? d.roles.map((roleName) => ({ '@type': 'OrganizationRole', roleName, memberOf: { '@id': org } }))
        : { '@id': org },
    } as Person,
    { '@type': 'Organization', '@id': org, name: d.chapterName, url: `${d.origin}/` } as Organization,
    {
      '@type': 'WebPage',
      '@id': `${d.url}#webpage`,
      url: d.url,
      name: `${d.businessName} · ${d.name}`,
      description: d.description,
      dateModified: d.updatedAt.toISOString(),
      about: { '@id': business },
      mainEntity: { '@id': business },
      isPartOf: { '@id': `${d.origin}/#website` },
      breadcrumb: breadcrumbs([
        { name: 'Home', url: `${d.origin}/` },
        { name: 'Members', url: `${d.origin}/chapter-members` },
        ...(d.category && d.categoryUrl ? [{ name: d.category, url: d.categoryUrl }] : []),
        { name: d.name, url: d.url },
      ]),
    } as WebPage,
  ];
  if (d.faq.length)
    nodes.push({
      '@type': 'FAQPage',
      '@id': `${d.url}#faq`,
      mainEntity: d.faq.map((f) => ({
        '@type': 'Question',
        name: f.question,
        acceptedAnswer: { '@type': 'Answer', text: plainText(f.answer) },
      })),
    } as FAQPage);
  return graph(nodes);
}

/* ── Chapter home ─────────────────────────────────────────────────────────────────────────── */

/** "Alternate Wednesdays" / "Every Thursday" → weekday and repeat (fortnightly or weekly). */
export function meetingSchedule(day: string | null, time: string | null) {
  const weekday = DAY.find((w) => day && new RegExp(w, 'i').test(day));
  if (!weekday) return null;
  const fortnightly = /alternate|every (other|2nd|second)|fortnight|15 days/i.test(day ?? '');
  const t = /(\d{1,2})[:.](\d{2})\s*(am|pm)?/i.exec(time ?? '');
  const hour = t ? (Number(t[1]) % 12) + (t[3]?.toLowerCase() === 'pm' ? 12 : 0) : null;
  return {
    weekday,
    repeatFrequency: fortnightly ? 'P2W' : 'P1W',
    startTime: hour !== null && t ? `${String(hour).padStart(2, '0')}:${t[2]}` : undefined,
  };
}

/** Next date (YYYY-MM-DD) on that weekday, today included. */
export function nextWeekday(weekday: string, today: string) {
  const d = new Date(`${today}T00:00:00Z`);
  const want = DAY.indexOf(weekday as (typeof DAY)[number]);
  d.setUTCDate(d.getUTCDate() + ((want - d.getUTCDay() + 7) % 7));
  return d.toISOString().slice(0, 10);
}

export function homeJsonLd(c: {
  origin: string;
  name: string;
  description: string;
  logo: string;
  venue: string | null;
  meetingDay: string | null;
  meetingTime: string | null;
  today: string;
  sameAs: string[];
  members: { name: string; businessName: string; url: string }[];
  events: { title: string; date: string; place?: string; text?: string; image?: string }[];
}): Graph {
  const org = chapterOrgId(c.origin);
  const place = c.venue
    ? {
        '@type': 'Place' as const,
        name: c.venue,
        address: {
          '@type': 'PostalAddress' as const,
          addressLocality: 'Vadodara',
          addressRegion: 'Gujarat',
          addressCountry: 'IN',
          streetAddress: c.venue,
        },
      }
    : undefined;
  const schedule = meetingSchedule(c.meetingDay, c.meetingTime);
  const nodes: Thing[] = [
    {
      '@type': 'WebSite',
      '@id': `${c.origin}/#website`,
      url: `${c.origin}/`,
      name: c.name,
      publisher: { '@id': org },
    },
    {
      '@type': 'Organization',
      '@id': org,
      name: c.name,
      url: `${c.origin}/`,
      logo: c.logo,
      description: c.description,
      address: {
        '@type': 'PostalAddress',
        addressLocality: 'Vadodara',
        addressRegion: 'Gujarat',
        addressCountry: 'IN',
        streetAddress: c.venue ?? undefined,
      },
      sameAs: c.sameAs,
      parentOrganization: { '@type': 'Organization', name: 'LVB India', url: 'https://lvb-india.com' },
      member: c.members.map((m) => ({
        '@type': 'Person',
        name: m.name,
        url: m.url,
        worksFor: { '@type': 'LocalBusiness', name: m.businessName, url: m.url },
      })),
    } as Organization,
  ];
  if (schedule)
    nodes.push({
      '@type': 'Event',
      '@id': `${c.origin}/#meeting`,
      name: `${c.name} chapter meeting`,
      description: `${c.meetingDay}${c.meetingTime ? `, ${c.meetingTime}` : ''}. Visitors are welcome: plan a visit on the website.`,
      startDate: `${nextWeekday(schedule.weekday, c.today)}${schedule.startTime ? `T${schedule.startTime}:00+05:30` : ''}`,
      eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
      eventStatus: 'https://schema.org/EventScheduled',
      eventSchedule: {
        '@type': 'Schedule',
        repeatFrequency: schedule.repeatFrequency,
        byDay: `https://schema.org/${schedule.weekday}`,
        startTime: schedule.startTime,
        scheduleTimezone: 'Asia/Kolkata',
      },
      location: place,
      organizer: { '@id': org },
      url: `${c.origin}/visit`,
    } as Event);
  for (const e of c.events) {
    const date = new Date(`${e.date} 12:00 UTC`);
    if (Number.isNaN(date.getTime())) continue;
    nodes.push({
      '@type': 'Event',
      name: e.title,
      startDate: date.toISOString().slice(0, 10),
      description: e.text || undefined,
      image: e.image || undefined,
      eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
      eventStatus: 'https://schema.org/EventScheduled',
      location: e.place ? { '@type': 'Place', name: e.place, address: e.place } : place,
      organizer: { '@id': org },
    } as Event);
  }
  return graph(nodes);
}

/* ── Directory and category pages ─────────────────────────────────────────────────────────── */

export function listJsonLd(c: {
  url: string;
  name: string;
  crumbs: { name: string; url: string }[];
  members: { name: string; businessName: string; url: string }[];
}): Graph {
  return graph([
    {
      '@type': 'CollectionPage',
      '@id': `${c.url}#webpage`,
      url: c.url,
      name: c.name,
      breadcrumb: breadcrumbs(c.crumbs),
      mainEntity: {
        '@type': 'ItemList',
        numberOfItems: c.members.length,
        itemListElement: c.members.map((m, i) => ({
          '@type': 'ListItem',
          position: i + 1,
          url: m.url,
          name: `${m.businessName} · ${m.name}`,
        })),
      } as ItemList,
    },
  ]);
}
