import { and, asc, eq, gte, inArray, isNotNull, isNull, lte, ne } from 'drizzle-orm';
import { z } from 'zod';
import type { Db } from '@/db';
import {
  categories,
  chapterContentBlocks,
  chapterTeams,
  chapters,
  ltTerms,
  media,
  members,
  profileSections,
  profiles,
  teamAssignments,
  users,
} from '@/db/schema';
import { todayIn } from '@/lib/format';
import type { Actor } from '@/server/auth/actor';
import { requirePermission } from '@/server/rbac/require';
import { getSetting } from '@/server/settings';
import { audit } from './audit';
import { ROLE_TITLE } from './lt-terms';
import { mediaUrls } from './media';
import { hiddenAfterGrace } from './reminders';

/**
 * Chapter home page (FR-CHAP-001/002, FR-TEAM-006): the owner's template (html/index.html) as editable
 * blocks. Each block is described once (fields + defaults from the template); the same description drives
 * the public page, the generic editor at /lt/chapter and server-side validation.
 */

export type Field =
  | {
      key: string;
      label: string;
      type: 'text' | 'textarea' | 'url' | 'image';
      max: number;
      hint?: string;
      optional?: boolean;
    }
  | { key: string; label: string; type: 'list'; max: number; item: string; fields: Field[] };

export type BlockDef = {
  key: string;
  title: string;
  description: string;
  fields: Field[];
  defaults: Record<string, unknown>;
};

const T = (key: string, label: string, max = 160, extra: Partial<Field> = {}) =>
  ({ key, label, type: 'text', max, ...extra }) as Field;
const A = (key: string, label: string, max = 1000, extra: Partial<Field> = {}) =>
  ({ key, label, type: 'textarea', max, ...extra }) as Field;
const U = (key: string, label: string) => ({ key, label, type: 'url', max: 500, optional: true }) as Field;
/** A photo: uploaded here (stored on our server) or an https link. */
const P = (key: string) =>
  ({
    key,
    label: 'Photo',
    type: 'image',
    max: 500,
    optional: true,
    hint: 'Upload a photo, or paste a link',
  }) as Field;
const L = (key: string, label: string, item: string, max: number, fields: Field[]) =>
  ({ key, label, type: 'list', item, max, fields }) as Field;

const IMG = 'https://lvbpluto.com/assets/frontassets/images';

export const BLOCKS: BlockDef[] = [
  {
    key: 'hero',
    title: 'Hero slides',
    description: 'The big banner at the top. Put *words in stars* to highlight them.',
    fields: [
      L('slides', 'Slides', 'Slide', 5, [
        T('kicker', 'Small line above', 60),
        T('title', 'Headline', 120),
        A('text', 'Text', 300),
        P('image'),
      ]),
    ],
    defaults: {
      slides: [
        {
          kicker: 'LVB Pluto · Vadodara',
          title: 'Where Vadodara’s businesses *grow together.*',
          text: 'A business networking chapter of LVB India. Entrepreneurs from different industries meet every 15 days, pass referrals and grow as one network.',
          image: `${IMG}/about/1771939894_about.jpg`,
        },
        {
          kicker: 'Mega V2V Conclave',
          title: 'One room. Every industry. *Real referrals.*',
          text: 'Members bring their networks together so every business in the chapter has more people talking about it.',
          image: `${IMG}/events/1770631376_6989b0d0974c6.png`,
        },
        {
          kicker: 'Mega Visitor Day',
          title: 'Your network is *your net worth.*',
          text: 'Visit a meeting as our guest, meet the members and see how structured networking works.',
          image: `${IMG}/events/1770640766_6989d57ed82de.jpg`,
        },
      ],
    },
  },
  {
    key: 'features',
    title: 'Highlights',
    description: 'The three cards under the banner.',
    fields: [L('items', 'Highlights', 'Highlight', 3, [T('title', 'Title', 60), T('text', 'Text', 80)])],
    defaults: {
      items: [
        { title: 'Meets every 15 days', text: 'Structured chapter meetings' },
        { title: 'Referral-driven growth', text: 'Members pass business to each other' },
        { title: 'Part of LVB India', text: 'A network across 95+ cities' },
      ],
    },
  },
  {
    key: 'about',
    title: 'About the chapter',
    description: 'The L-V-B story, values, mission and the “at a glance” card.',
    fields: [
      T('heading', 'Heading', 120),
      A('lead', 'Introduction', 600),
      L('letters', 'Letters', 'Letter', 3, [
        T('letter', 'Letter', 2),
        T('word', 'Word', 30),
        A('text', 'Meaning', 300),
      ]),
      L('values', 'Values', 'Value', 6, [T('label', 'Value', 40)]),
      A('mission', 'Mission', 300),
      T('meetings', 'Meetings (glance card)', 60),
      T('partOf', 'Part of (glance card)', 80),
      T('since', 'Running since (glance card)', 40),
      U('learnMore', 'Learn more link'),
    ],
    defaults: {
      heading: 'Three letters. *One growing network.*',
      lead: 'LVB is one of India’s fastest-growing business networking communities, founded on August 12 by two childhood friends. LVB Pluto is its chapter in Vadodara, where local entrepreneurs grow together through structured, result-oriented networking.',
      letters: [
        {
          letter: 'L',
          word: 'Local',
          text: 'It starts in our own city. Vadodara’s entrepreneurs, startups and professionals supporting one another first.',
        },
        {
          letter: 'V',
          word: 'Vocal',
          text: 'Members speak up for each other, recommending trusted businesses to their own customers, friends and networks.',
        },
        {
          letter: 'B',
          word: 'Business',
          text: 'Every meeting and connection is aimed at real business: referrals, collaborations and growth for every member.',
        },
      ],
      values: [
        { label: 'Integrity' },
        { label: 'Trust' },
        { label: 'Respect' },
        { label: 'Growth through contribution' },
      ],
      mission: 'To develop every businessman personally or socially who wants to enhance their business.',
      meetings: 'Every 15 days',
      partOf: 'LVB Vadodara · LVB India',
      since: '4+ years',
      learnMore: 'https://www.lvb-india.com/',
    },
  },
  {
    key: 'stats',
    title: 'Numbers',
    description: 'The band of four numbers.',
    fields: [
      L('items', 'Numbers', 'Number', 4, [
        T('value', 'Number', 12, { hint: 'E.g. 95+' }),
        T('label', 'Label', 60),
      ]),
    ],
    defaults: {
      items: [
        { value: '95+', label: 'Cities across India' },
        { value: '6,710+', label: 'LVB members nationwide' },
        { value: '200+', label: 'Entrepreneurs in LVB Vadodara' },
        { value: '4+', label: 'Years of LVB Pluto' },
      ],
    },
  },
  {
    key: 'how',
    title: 'How the chapter works',
    description: 'The five steps. One point per line.',
    fields: [
      T('heading', 'Heading', 120),
      A('lead', 'Introduction', 300),
      L('steps', 'Steps', 'Step', 6, [
        T('title', 'Title', 60),
        T('short', 'Short line', 80),
        A('desc', 'Description', 500),
        A('points', 'Points (one per line)', 500),
      ]),
    ],
    defaults: {
      heading: 'How the chapter works',
      lead: 'Five things every LVB Pluto member takes part in.',
      steps: [
        {
          title: 'Meet every 15 days',
          short: 'Regular chapter meetings',
          desc: 'Every 15 days the chapter meets in person. Each member introduces their business and shares the kind of work they are looking for.',
          points:
            'Short business introduction by every member\nShare the referral you are looking for\nWelcome visitors and new members',
        },
        {
          title: 'Give and ask referrals',
          short: 'Business passed between members',
          desc: 'Members pass genuine business references to one another, so every member has a group of people recommending their work.',
          points:
            'Pass references from your own network\nPost your ask and give on the chapter group or LVB app\nFollow up so every referral turns into business',
        },
        {
          title: 'Build one-to-one trust',
          short: 'Know each other’s business',
          desc: 'Between meetings, members meet individually to understand each other’s work. Referrals are made with confidence when you know the business well.',
          points:
            'Meet members one-to-one\nUnderstand their services and ideal customers\nRecommend with confidence',
        },
        {
          title: 'Connect across cities',
          short: 'The LVB network beyond Vadodara',
          desc: 'LVB Pluto is part of a national network. Members connect with chapters in other cities through online sessions, the LVB app and large events.',
          points:
            'Inter-city networking sessions on Zoom\nConclaves and events such as Mega V2V\nCategory-wise search of members in the LVB app',
        },
        {
          title: 'Learn and lead',
          short: 'Training, webinars, leadership',
          desc: 'Members grow personally as well as professionally through LVB learning programmes and by taking up roles in the chapter.',
          points:
            'Monthly business webinars\nOnboarding training for new members\nOpportunities to take a leadership role',
        },
      ],
    },
  },
  {
    key: 'directors',
    title: 'Directors',
    description: 'LVB Vadodara directors (Q10: shown on the site, no accounts).',
    fields: [
      L('people', 'Directors', 'Director', 6, [T('name', 'Name', 80), T('role', 'Role', 80), P('photo')]),
    ],
    defaults: {
      people: [
        {
          name: 'Chintan Makkad',
          role: 'Executive Director, LVB Vadodara',
          photo: `${IMG}/members/dteam/695bb3504762d_1767617360.jpg`,
        },
        {
          name: 'Vaishakh Patel',
          role: 'Executive Director, LVB Vadodara',
          photo: `${IMG}/members/dteam/695bb5eb93db3_1767618027.jpg`,
        },
        {
          name: 'Devang Patel',
          role: 'Support Director, LVB Pluto',
          photo: `${IMG}/members/dteam/695b8d957bd36_1767607701.jpg`,
        },
      ],
    },
  },
  {
    key: 'messages',
    title: 'Directors’ messages',
    description: 'One message per tab. Separate paragraphs with an empty line.',
    fields: [
      L('items', 'Messages', 'Message', 3, [
        T('tab', 'Tab name', 40),
        T('title', 'Title', 80),
        A('body', 'Message', 3000),
        T('sign', 'Signed', 80),
        T('signRole', 'Role', 80),
      ]),
    ],
    defaults: {
      items: [
        {
          tab: 'Executive Directors',
          title: 'Executive Directors’ message',
          body: 'At LVB Vadodara, we’re more than a networking group, we’re a dynamic community of 200+ entrepreneurs committed to empowering local businesses through meaningful connections, structured collaboration and trusted referrals.\n\nAs part of the 1,000+ strong national LVB network, we take pride in building an ecosystem where startups, solo-preneurs and seasoned professionals grow together. Our biweekly meetings, workshops and leadership forums are designed to create real opportunities, inspire innovation and foster strategic alliances.\n\nGuided by our core values — Integrity, Trust, Respect and Growth through Contribution — we aim to position Vadodara as a benchmark of entrepreneurial synergy in India.\n\nJoin us in co-creating a future where every local voice contributes to national progress. Together, let’s grow with purpose and lead with impact.',
          sign: 'Thank you',
          signRole: 'Executive Directors, LVB Vadodara',
        },
        {
          tab: 'Support Director',
          title: 'Director’s message',
          body: 'Dear Members and Esteemed Visitors, welcome to our LVB Pluto business networking chapter, a thriving community built on trust, collaboration and shared success. In today’s fast-moving world, one truth stands tall: your network is your net worth.\n\nHere, we don’t just exchange cards, we build relationships that grow businesses and transform lives.\n\nEvery handshake, every referral and every conversation is a step toward mutual growth. As Director, I encourage each of you to actively participate, support one another and generously share your expertise. Together, let’s create an ecosystem where businesses don’t just survive, they thrive through connection.\n\nLet’s grow forward together!',
          sign: 'Warm regards, Devang Patel',
          signRole: 'Support Director, LVB Pluto',
        },
      ],
    },
  },
  {
    key: 'events',
    title: 'Events',
    description: 'Recent and upcoming chapter events.',
    fields: [
      L('items', 'Events', 'Event', 9, [
        T('date', 'Date', 30, { hint: 'E.g. 23 Mar 2026' }),
        T('title', 'Title', 100),
        T('place', 'Place', 120),
        A('text', 'Description', 300),
        P('image'),
        U('link', 'More info link'),
      ]),
    ],
    defaults: {
      items: [
        {
          date: '23 Mar 2026',
          title: 'Biz Sports 3',
          place: 'Vadodara Sports Arena, Gujarat',
          text: 'A sports championship designed for entrepreneurs and business leaders.',
          image: `${IMG}/events/1770641466_6989d83ad844b.jpg`,
          link: '',
        },
        {
          date: '17 Jan 2026',
          title: 'Mega V2V Conclave Vadodara',
          place: 'Reva Grand Party Lawn, Sevasi Rd',
          text: 'A gathering of industry leaders, innovators and members from across the LVB network.',
          image: `${IMG}/events/1770631376_6989b0d0974c6.png`,
          link: '',
        },
        {
          date: '16 Jul 2025',
          title: 'Mega Visitor Day',
          place: 'Grand Mercure, Sayajigunj',
          text: 'An open day for visitors to experience a chapter meeting and meet members.',
          image: `${IMG}/events/1770640766_6989d57ed82de.jpg`,
          link: '',
        },
      ],
    },
  },
  {
    key: 'testimonials',
    title: 'Testimonials',
    description: 'What members and visitors say about the chapter. Hidden while empty.',
    fields: [
      L('items', 'Testimonials', 'Testimonial', 9, [
        A('quote', 'Quote', 500),
        T('name', 'Name', 80),
        T('business', 'Business', 120, { optional: true }),
      ]),
    ],
    defaults: { items: [] },
  },
  {
    key: 'visit',
    title: 'Visit the chapter',
    description: 'The “attend a meeting as our guest” section with the form.',
    fields: [T('heading', 'Heading', 120), A('lead', 'Text', 400)],
    defaults: {
      heading: 'Attend a meeting as our guest',
      lead: 'See how referrals work and meet members from different industries. Tell us about your business and the chapter team will reserve a seat for you.',
    },
  },
];

const fieldSchema = (f: Field): z.ZodType => {
  if (f.type === 'list')
    return z
      .array(z.object(Object.fromEntries(f.fields.map((x) => [x.key, fieldSchema(x)]))))
      .max(f.max, `Up to ${f.max}`);
  let s = z.string().trim().max(f.max, `Keep it under ${f.max} characters`);
  if (f.type === 'url')
    s = s.refine(
      (v) => !v || /^https:\/\/[^\s]+$/.test(v),
      'Use a full https:// link',
    ) as unknown as z.ZodString;
  if (f.type === 'image')
    s = s.refine(
      (v) => !v || /^https:\/\/[^\s]+$/.test(v) || /^\/media\/m\/[0-9a-f-]{36}\/\d{2,4}\.webp$/.test(v),
      'Upload a photo, or use a full https:// link',
    ) as unknown as z.ZodString;
  return f.optional || f.type === 'url' || f.type === 'image' ? s.optional().default('') : s;
};
export const blockSchema = (def: BlockDef) =>
  z.object(Object.fromEntries(def.fields.map((f) => [f.key, fieldSchema(f)])));

/** Every block with the saved content over the template defaults. */
export async function homeBlocks(db: Db, chapterId: number) {
  const rows = await db
    .select({ key: chapterContentBlocks.blockKey, content: chapterContentBlocks.content })
    .from(chapterContentBlocks)
    .where(eq(chapterContentBlocks.chapterId, chapterId));
  const saved = new Map(rows.map((r) => [r.key, r.content]));
  return Object.fromEntries(
    BLOCKS.map((b) => [b.key, { ...b.defaults, ...(saved.get(b.key) ?? {}) }]),
  ) as Record<string, Record<string, unknown>>;
}

/** FR-CHAP-002: editors are Super Admin + the LT roles in settings (permission `chapter_home.edit`). */
export async function saveBlock(db: Db, actor: Actor | null, key: string, raw: unknown) {
  const me = await requirePermission(db, actor, 'chapter_home.edit');
  const def = BLOCKS.find((b) => b.key === key);
  if (!def) throw new Error('Unknown block');
  const content = blockSchema(def).parse(raw) as Record<string, unknown>;
  const [before] = await db
    .select({ content: chapterContentBlocks.content })
    .from(chapterContentBlocks)
    .where(and(eq(chapterContentBlocks.chapterId, me.chapterId), eq(chapterContentBlocks.blockKey, key)));
  await db
    .insert(chapterContentBlocks)
    .values({
      chapterId: me.chapterId,
      blockKey: key,
      content,
      position: BLOCKS.indexOf(def),
      updatedBy: me.userId,
    })
    .onDuplicateKeyUpdate({ set: { content, updatedBy: me.userId } });
  await audit(db, {
    chapterId: me.chapterId,
    actorUserId: me.userId,
    action: 'chapter_home.edited',
    targetType: 'block',
    targetId: key,
    before: (before?.content as Record<string, unknown> | undefined) ?? null,
    after: content,
  });
  return content;
}

/* ── Live data for the home page (never private fields) ─────────────────────────────── */

/** Published, visible members for cards and counts (FR-CHAP-007). */
export async function publicRoster(db: Db, chapterId: number) {
  const rows = await db
    .select({
      id: members.id,
      slug: members.slug,
      name: users.name,
      businessName: members.businessName,
      category: categories.name,
      categorySlug: categories.slug,
      city: members.city,
      expiresOn: members.expiresOn,
      userId: members.userId,
      tagline: profiles.tagline,
      updatedAt: profiles.updatedAt,
      contact: profiles.contact,
      meet: profileSections.content,
      avatarKey: media.r2Key,
      avatarWidth: media.width,
      avatarAlt: media.altText,
    })
    .from(members)
    .innerJoin(users, eq(users.id, members.userId))
    .leftJoin(categories, eq(categories.id, members.categoryId))
    .leftJoin(profiles, and(eq(profiles.memberId, members.id), eq(profiles.state, 'published')))
    .leftJoin(
      profileSections,
      and(
        eq(profileSections.profileId, profiles.id),
        eq(profileSections.type, 'who_i_want_to_meet'),
        eq(profileSections.visible, true),
      ),
    )
    .leftJoin(media, and(eq(media.id, profiles.avatarMediaId), eq(media.visibility, 'public')))
    .where(
      and(
        eq(members.chapterId, chapterId),
        isNotNull(members.publishedAt),
        inArray(members.status, ['active', 'on_hold']),
      ),
    )
    .orderBy(asc(users.name));
  // Same rule as a member page (publicMember): hidden after the grace period when auto-hide is on.
  const hidden = await Promise.all(rows.map((r) => hiddenAfterGrace(db, chapterId, r.expiresOn)));
  // Current LT role per person (the template's role badge on cards).
  const today = todayIn();
  const lt = await db
    .select({ userId: ltTerms.userId, role: ltTerms.role })
    .from(ltTerms)
    .where(and(eq(ltTerms.chapterId, chapterId), lte(ltTerms.startsOn, today), gte(ltTerms.endsOn, today)));
  const ltRole = new Map(lt.map((t) => [t.userId, ROLE_TITLE[t.role]]));
  return rows
    .filter((_, i) => !hidden[i])
    .map(({ avatarKey, avatarWidth, avatarAlt, ...r }) => {
      // Only what the member page already shows publicly: public phones, never the email (FR-SITE-016).
      const phones = (r.contact?.phones ?? []).filter((p) => p.public);
      return {
        id: r.id,
        slug: r.slug,
        name: r.name,
        businessName: r.businessName,
        category: r.category,
        categorySlug: r.categorySlug,
        city: r.city, // expiresOn stays private (FR-MSHIP-004)
        role: ltRole.get(r.userId) ?? null,
        tagline: r.tagline ?? null,
        /** Published page's last change (sitemap lastmod, 6C). */
        updatedAt: r.updatedAt ?? null,
        refer: ((r.meet as { idealClient?: string } | null)?.idealClient ?? null) || null,
        whatsapp: phones.find((p) => p.whatsapp)?.number ?? null,
        phone: phones[0]?.number ?? null,
        href: r.slug ? `/${r.slug}` : `/m/${r.id}`,
        avatar: avatarKey
          ? {
              alt: avatarAlt ?? r.name,
              ...mediaUrls({ r2Key: avatarKey, kind: 'avatar', width: avatarWidth }),
            }
          : null,
      };
    });
}
export type RosterMember = Awaited<ReturnType<typeof publicRoster>>[number];

/** Current LT (from LT terms) and chapter teams (FR-TEAM-006): only members whose pages are public. */
export async function chapterPeople(db: Db, chapterId: number, roster: RosterMember[], today = todayIn()) {
  const byId = new Map(roster.map((m) => [m.id, m]));
  const lt = await db
    .select({ role: ltTerms.role, memberId: members.id, name: users.name })
    .from(ltTerms)
    .innerJoin(users, eq(users.id, ltTerms.userId))
    .leftJoin(members, eq(members.userId, users.id))
    .where(and(eq(ltTerms.chapterId, chapterId), lte(ltTerms.startsOn, today), gte(ltTerms.endsOn, today)));
  const order = ['president', 'vice_president', 'secretary', 'treasurer'];
  const leadership = lt
    .sort((a, b) => order.indexOf(a.role) - order.indexOf(b.role))
    .map((t) => ({
      role: ROLE_TITLE[t.role],
      name: t.name,
      member: t.memberId ? (byId.get(t.memberId) ?? null) : null,
    }));

  const assignments = await db
    .select({
      teamId: chapterTeams.id,
      team: chapterTeams.name,
      memberId: teamAssignments.memberId,
      position: teamAssignments.position,
      title: teamAssignments.displayTitle,
    })
    .from(teamAssignments)
    .innerJoin(chapterTeams, eq(chapterTeams.id, teamAssignments.teamId))
    .where(
      and(
        eq(chapterTeams.chapterId, chapterId),
        isNull(chapterTeams.archivedAt),
        ne(chapterTeams.name, 'Leadership Team'),
        lte(teamAssignments.startsOn, today),
        gte(teamAssignments.endsOn, today),
      ),
    )
    .orderBy(asc(chapterTeams.position), asc(teamAssignments.position));
  const teams = new Map<
    number,
    { name: string; people: { member: RosterMember; title: string; lead: boolean }[] }
  >();
  for (const a of assignments) {
    const member = byId.get(a.memberId);
    if (!member) continue; // hidden members never appear (FR-CHAP-007)
    const t = teams.get(a.teamId) ?? { name: a.team, people: [] };
    t.people.push({ member, title: a.title, lead: a.position === 'lead' });
    teams.set(a.teamId, t);
  }
  return { leadership, teams: [...teams.values()] };
}

export async function chapterInfo(db: Db, chapterId: number) {
  const [[c], contactEmail, contactPhone] = await Promise.all([
    db.select().from(chapters).where(eq(chapters.id, chapterId)),
    getSetting(db, chapterId, 'general', 'contactEmail'),
    getSetting(db, chapterId, 'general', 'contactPhone'),
  ]);
  return {
    name: c?.name ?? 'LVB Pluto',
    meetingDay: c?.meetingDay ?? null,
    meetingTime: c?.meetingTime ?? null,
    venue: c?.venue ?? null,
    contactEmail,
    contactPhone,
  };
}
