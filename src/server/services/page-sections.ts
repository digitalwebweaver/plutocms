import { and, asc, desc, eq, inArray, sql } from 'drizzle-orm';
import { z } from 'zod';
import type { Db } from '@/db';
import { media, members, profiles, profileSections, socialLinks, testimonials } from '@/db/schema';
import type { Actor } from '@/server/auth/actor';
import { requirePermission } from '@/server/rbac/require';
import { getSetting } from '@/server/settings';
import { audit } from './audit';
import { MediaError, mediaUrls } from './media';
import { ltEdited } from './events';
import { EditorError } from './page-editor';

/**
 * Optional sections (FR-SITE-008/009/011, FR-SEO-008) and the page layout: which sections show and in
 * what order (FR-SITE-001/002, FR-APP-010). Hero is always first and the chapter footer always last.
 * Content without its own table lives in `profile_sections.content`, one Zod schema per type (D46).
 */

/** Page order of every movable section; required ones can move but not hide. */
export const LAYOUT: { type: string; title: string; required: boolean }[] = [
  { type: 'quick_actions', title: 'Quick actions', required: true },
  { type: 'about_business', title: 'About the business', required: true },
  { type: 'about_member', title: 'About you', required: true },
  { type: 'services', title: 'Products and services', required: true },
  { type: 'gallery', title: 'Gallery', required: false },
  { type: 'who_i_want_to_meet', title: 'Who I want to meet', required: false },
  { type: 'testimonials', title: 'Testimonials', required: false },
  { type: 'certificates', title: 'Certificates and awards', required: false },
  { type: 'downloads', title: 'Brochure and downloads', required: false },
  { type: 'faq', title: 'Questions and answers', required: false },
  { type: 'social', title: 'Social links', required: false },
  { type: 'contact', title: 'Contact and location', required: true },
  { type: 'payments', title: 'Payments', required: false },
];

export const SOCIAL_PLATFORMS = {
  website: { label: 'Website', host: null },
  linkedin: { label: 'LinkedIn', host: /(^|\.)linkedin\.com$/ },
  instagram: { label: 'Instagram', host: /(^|\.)instagram\.com$/ },
  facebook: { label: 'Facebook', host: /(^|\.)(facebook|fb)\.com$/ },
  youtube: { label: 'YouTube', host: /(^|\.)(youtube\.com|youtu\.be)$/ },
  x: { label: 'X (Twitter)', host: /(^|\.)(x|twitter)\.com$/ },
  google: {
    label: 'Google Business Profile',
    host: /(^|\.)(google\.com|g\.page|maps\.app\.goo\.gl|goo\.gl)$/,
  },
  justdial: { label: 'JustDial', host: /(^|\.)justdial\.com$/ },
  indiamart: { label: 'IndiaMART', host: /(^|\.)indiamart\.com$/ },
} as const;
export type SocialPlatform = keyof typeof SOCIAL_PLATFORMS;

const https = z
  .string()
  .trim()
  .max(500)
  .refine((v) => /^https:\/\/[^\s/]+\.[^\s]+$/.test(v), 'Use a full https:// link');

/** Videos: YouTube (privacy-enhanced embed later) and Instagram posts/reels only. */
export function videoId(url: string): { provider: 'youtube' | 'instagram'; id: string } | null {
  try {
    const u = new URL(url);
    if (u.protocol !== 'https:') return null;
    const h = u.hostname.replace(/^www\.|^m\./, '');
    if (h === 'youtu.be')
      return /^[\w-]{11}$/.test(u.pathname.slice(1))
        ? { provider: 'youtube', id: u.pathname.slice(1) }
        : null;
    if (h === 'youtube.com') {
      const id = u.searchParams.get('v') ?? u.pathname.match(/^\/(?:shorts|embed|live)\/([\w-]{11})/)?.[1];
      return id && /^[\w-]{11}$/.test(id) ? { provider: 'youtube', id } : null;
    }
    if (h === 'instagram.com') {
      const id = u.pathname.match(/^\/(?:p|reel)\/([\w-]+)/)?.[1];
      return id ? { provider: 'instagram', id } : null;
    }
  } catch {
    /* not a URL */
  }
  return null;
}

const optText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Keep it under ${max} characters`)
    .optional()
    .transform((v) => v || undefined);

export const OPTIONAL_SCHEMAS = {
  gallery: z.object({
    items: z
      .array(
        z.union([
          z.object({ mediaId: z.number().int().positive(), caption: optText(140) }),
          z.object({
            video: https.refine((v) => !!videoId(v), 'Use a YouTube or Instagram link'),
            caption: optText(140),
          }),
        ]),
      )
      .default([]),
  }),
  who_i_want_to_meet: z.object({
    idealClient: optText(300),
    idealPartner: optText(300),
    asks: z
      .array(z.string().trim().max(160))
      .max(3)
      .default([])
      .transform((a) => a.filter(Boolean)),
    keywords: z.array(z.string().trim().min(1).max(40)).max(15).default([]),
  }),
  certificates: z.object({
    items: z
      .array(
        z.object({
          kind: z.enum(['certificate', 'award', 'registration']),
          title: z.string().trim().min(2, 'Give it a name').max(140),
          issuer: optText(120),
          year: z.coerce.number().int().min(1950).max(new Date().getFullYear()).optional(),
          number: optText(60),
          mediaId: z.number().int().positive().optional(),
        }),
      )
      .max(30)
      .default([]),
  }),
  downloads: z.object({
    items: z
      .array(
        z.object({
          title: z.string().trim().min(2, 'Give it a title').max(120),
          mediaId: z.number().int().positive(),
        }),
      )
      .max(10, 'Up to 10 downloads')
      .default([]),
  }),
  payments: z.object({
    upiId: z
      .string()
      .trim()
      .max(60)
      .optional()
      .transform((v) => v || undefined)
      .refine((v) => !v || /^[\w.-]{2,}@[a-zA-Z][\w]{1,}$/.test(v), 'Enter a UPI ID like name@okhdfcbank'),
    payeeName: optText(80),
    bankOnRequest: z.boolean().default(false),
  }),
} as const;
export type OptionalType = keyof typeof OPTIONAL_SCHEMAS;

const faqSchema = z
  .array(
    z.object({
      q: z.string().trim().min(5, 'Write the question').max(200),
      a: z.string().trim().min(5, 'Write the answer').max(1000),
    }),
  )
  .max(15, 'Up to 15 questions');

const socialSchema = z
  .array(
    z.object({
      platform: z.enum(Object.keys(SOCIAL_PLATFORMS) as [SocialPlatform, ...SocialPlatform[]]),
      url: https,
    }),
  )
  .max(12)
  .superRefine((links, ctx) =>
    links.forEach((l, i) => {
      const host = SOCIAL_PLATFORMS[l.platform].host;
      if (host && !host.test(new URL(l.url).hostname.replace(/^www\./, '')))
        ctx.addIssue({
          code: 'custom',
          path: [i, 'url'],
          message: `That isn’t a ${SOCIAL_PLATFORMS[l.platform].label} link`,
        });
    }),
  );

const testimonialInput = z.object({
  authorName: z.string().trim().min(2, 'Who said it?').max(120),
  company: z
    .string()
    .trim()
    .max(160)
    .optional()
    .transform((v) => v || null),
  quote: z.string().trim().min(10, 'Add what they said').max(800),
  rating: z.coerce.number().int().min(1).max(5).optional().nullable(),
});

async function draftFor(db: Db, actor: Actor | null, memberId: number) {
  const me = await requirePermission(db, actor, 'profile.edit.own', { memberId });
  const [row] = await db
    .select({ id: profiles.id, faq: profiles.faq, chapterId: members.chapterId })
    .from(profiles)
    .innerJoin(members, eq(members.id, profiles.memberId))
    .where(and(eq(profiles.memberId, memberId), eq(profiles.state, 'draft')));
  if (!row || row.chapterId !== me.chapterId) throw new EditorError('Page not found.');
  return { me, draftId: row.id, faq: row.faq };
}

async function auditOther(
  db: Db,
  me: Actor,
  memberId: number,
  section: string,
  before: unknown,
  after: unknown,
) {
  if (me.memberId === memberId) return;
  await audit(db, {
    chapterId: me.chapterId,
    actorUserId: me.userId,
    action: 'profile.section_edited',
    targetType: 'member',
    targetId: memberId,
    before: { section, value: before ?? null },
    after: { section, value: after ?? null },
  });
  await ltEdited(db, me, memberId);
}

/** Sections the chapter allows (settings member_page.*), so 6A can switch them without code. */
export async function allowedSections(db: Db, chapterId: number) {
  const [allowed, testimonialsOn, paymentsOn] = await Promise.all([
    getSetting(db, chapterId, 'member_page', 'allowedOptionalSections') as Promise<readonly string[]>,
    getSetting(db, chapterId, 'member_page', 'testimonialsEnabled') as Promise<boolean>,
    getSetting(db, chapterId, 'member_page', 'paymentsEnabled') as Promise<boolean>,
  ]);
  return LAYOUT.filter(
    (s) =>
      s.required ||
      s.type === 'faq' ||
      (allowed.includes(s.type) &&
        (s.type !== 'testimonials' || testimonialsOn) &&
        (s.type !== 'payments' || paymentsOn)),
  );
}

/**
 * The draft's layout rows, created on first use: required sections visible, optional ones hidden until
 * the member turns them on. Returned in page order.
 */
export async function pageLayout(db: Db, actor: Actor | null, memberId: number) {
  const { me, draftId } = await draftFor(db, actor, memberId);
  const allowed = await allowedSections(db, me.chapterId);
  await db
    .insert(profileSections)
    .values(
      allowed.map((s, position) => ({ profileId: draftId, type: s.type, visible: s.required, position })),
    )
    .onDuplicateKeyUpdate({ set: { type: sql`type` } });
  const rows = await db
    .select({
      type: profileSections.type,
      visible: profileSections.visible,
      position: profileSections.position,
      content: profileSections.content,
    })
    .from(profileSections)
    .where(eq(profileSections.profileId, draftId))
    .orderBy(asc(profileSections.position), asc(profileSections.id));
  const byType = new Map(allowed.map((s) => [s.type, s]));
  return rows
    .filter((r) => byType.has(r.type))
    .map((r) => ({
      ...(byType.get(r.type) as (typeof LAYOUT)[number]),
      visible: r.visible || !!byType.get(r.type)?.required,
      content: r.content,
    }));
}

/** FR-SITE-002: save the order (Hero and footer aren't in the list, so they can't move). */
export async function reorderSections(db: Db, actor: Actor | null, memberId: number, order: unknown) {
  const types = z.array(z.string().max(40)).max(LAYOUT.length).parse(order);
  const current = await pageLayout(db, actor, memberId);
  const { me, draftId } = await draftFor(db, actor, memberId);
  const known = current.map((s) => s.type);
  if (
    types.length !== known.length ||
    new Set(types).size !== types.length ||
    !types.every((t) => known.includes(t))
  )
    throw new EditorError('The section list changed. Reload and try again.');
  await db.transaction(async (tx) => {
    for (const [position, type] of types.entries())
      await tx
        .update(profileSections)
        .set({ position })
        .where(and(eq(profileSections.profileId, draftId), eq(profileSections.type, type)));
  });
  await auditOther(db, me, memberId, 'order', known, types);
}

/** Turn an optional section on or off (required sections always show). */
export async function setSectionVisible(
  db: Db,
  actor: Actor | null,
  memberId: number,
  type: string,
  visible: boolean,
) {
  const layout = await pageLayout(db, actor, memberId);
  const s = layout.find((x) => x.type === type);
  if (!s) throw new EditorError('Unknown section.');
  if (s.required) throw new EditorError('Required sections are always on your page.');
  const { me, draftId } = await draftFor(db, actor, memberId);
  await db
    .update(profileSections)
    .set({ visible: !!visible })
    .where(and(eq(profileSections.profileId, draftId), eq(profileSections.type, type)));
  await auditOther(db, me, memberId, `${type}.visible`, s.visible, !!visible);
}

/** Every media id referenced must be this member's, of the right kind (gallery/certificate/pdf). */
async function checkMedia(db: Db, memberId: number, ids: number[], kind: 'gallery' | 'certificate' | 'pdf') {
  if (!ids.length) return;
  const rows = await db
    .select({ id: media.id, owner: media.ownerMemberId, kind: media.kind })
    .from(media)
    .where(inArray(media.id, ids));
  if (rows.length !== new Set(ids).size || rows.some((r) => r.owner !== memberId || r.kind !== kind))
    throw new MediaError('One of the files can’t be used here.');
}

/** Save an optional section's content (auto-save). */
export async function saveOptional(
  db: Db,
  actor: Actor | null,
  memberId: number,
  type: OptionalType,
  raw: unknown,
) {
  if (!Object.hasOwn(OPTIONAL_SCHEMAS, type)) throw new EditorError('Unknown section.');
  const { me, draftId } = await draftFor(db, actor, memberId);
  const allowed = await allowedSections(db, me.chapterId);
  if (!allowed.some((s) => s.type === type))
    throw new EditorError('This section is switched off for the chapter.');
  const data = OPTIONAL_SCHEMAS[type].parse(raw) as Record<string, unknown>;

  if (type === 'gallery') {
    const items = (data as z.infer<(typeof OPTIONAL_SCHEMAS)['gallery']>).items;
    const limit = (await getSetting(db, me.chapterId, 'member_page', 'galleryLimit')) as number;
    if (items.length > limit) throw new EditorError(`The gallery holds up to ${limit} items.`, 'items');
    await checkMedia(
      db,
      memberId,
      items.flatMap((i) => ('mediaId' in i ? [i.mediaId] : [])),
      'gallery',
    );
  }
  if (type === 'certificates')
    await checkMedia(
      db,
      memberId,
      (data as z.infer<(typeof OPTIONAL_SCHEMAS)['certificates']>).items.flatMap((i) =>
        i.mediaId ? [i.mediaId] : [],
      ),
      'certificate',
    );
  if (type === 'downloads')
    await checkMedia(
      db,
      memberId,
      (data as z.infer<(typeof OPTIONAL_SCHEMAS)['downloads']>).items.map((i) => i.mediaId),
      'pdf',
    );

  await pageLayout(db, actor, memberId); // make sure the row exists
  const [before] = await db
    .select({ content: profileSections.content })
    .from(profileSections)
    .where(and(eq(profileSections.profileId, draftId), eq(profileSections.type, type)));
  await db
    .update(profileSections)
    .set({ content: data })
    .where(and(eq(profileSections.profileId, draftId), eq(profileSections.type, type)));
  await auditOther(db, me, memberId, type, before?.content, data);
  return data;
}

/** FR-SEO-008: FAQ pairs live in profiles.faq (also used for FAQPage structured data). */
export async function saveFaq(db: Db, actor: Actor | null, memberId: number, raw: unknown) {
  const { me, draftId, faq } = await draftFor(db, actor, memberId);
  const items = faqSchema.parse(raw);
  await db.update(profiles).set({ faq: items }).where(eq(profiles.id, draftId));
  await auditOther(db, me, memberId, 'faq', faq, items);
}

/** Social links replace the list in one go (small, ordered). */
export async function saveSocial(db: Db, actor: Actor | null, memberId: number, raw: unknown) {
  const { me, draftId } = await draftFor(db, actor, memberId);
  const links = socialSchema.parse(raw);
  const before = await db
    .select({ platform: socialLinks.platform, url: socialLinks.url })
    .from(socialLinks)
    .where(eq(socialLinks.profileId, draftId));
  await db.transaction(async (tx) => {
    // By primary key: a no-match DELETE … WHERE profile_id gap-locks and parallel saves deadlock.
    const ids = before.length
      ? (
          await tx.select({ id: socialLinks.id }).from(socialLinks).where(eq(socialLinks.profileId, draftId))
        ).map((r) => r.id)
      : [];
    if (ids.length) await tx.delete(socialLinks).where(inArray(socialLinks.id, ids));
    if (links.length)
      await tx
        .insert(socialLinks)
        .values(links.map((l, position) => ({ profileId: draftId, ...l, position })));
  });
  await auditOther(db, me, memberId, 'social', before, links);
}

/**
 * FR-SITE-009: a testimonial the member adds (or edits) waits for LT approval; the published page shows
 * approved ones only (`approvedTestimonials`).
 */
export async function saveTestimonial(
  db: Db,
  actor: Actor | null,
  memberId: number,
  id: number | null,
  raw: unknown,
) {
  const { me, draftId } = await draftFor(db, actor, memberId);
  const input = testimonialInput.parse(raw);
  if (id) {
    const [t] = await db
      .select()
      .from(testimonials)
      .where(and(eq(testimonials.id, id), eq(testimonials.profileId, draftId)));
    if (!t) throw new EditorError('Testimonial not found.');
    await db
      .update(testimonials)
      .set({ ...input, status: 'pending', approvedBy: null })
      .where(eq(testimonials.id, id));
    await auditOther(db, me, memberId, 'testimonial', t, input);
    return id;
  }
  const [count] = await db
    .select({ n: sql<number>`COUNT(*)` })
    .from(testimonials)
    .where(eq(testimonials.profileId, draftId));
  if (Number(count?.n ?? 0) >= 20) throw new EditorError('Up to 20 testimonials.');
  const [res] = await db.insert(testimonials).values({ profileId: draftId, ...input, status: 'pending' });
  await auditOther(db, me, memberId, 'testimonial', null, input);
  return res.insertId;
}

export async function deleteTestimonial(db: Db, actor: Actor | null, memberId: number, id: number) {
  const { me, draftId } = await draftFor(db, actor, memberId);
  const [t] = await db
    .select()
    .from(testimonials)
    .where(and(eq(testimonials.id, id), eq(testimonials.profileId, draftId)));
  if (!t) throw new EditorError('Testimonial not found.');
  await db.delete(testimonials).where(eq(testimonials.id, id));
  await auditOther(db, me, memberId, 'testimonial', t, null);
}

/** What 3E's publish snapshot and 3G's page read: approved testimonials only. */
export async function approvedTestimonials(db: Db, profileId: number) {
  return db
    .select({
      authorName: testimonials.authorName,
      company: testimonials.company,
      quote: testimonials.quote,
      rating: testimonials.rating,
    })
    .from(testimonials)
    .where(and(eq(testimonials.profileId, profileId), eq(testimonials.status, 'approved')))
    .orderBy(desc(testimonials.createdAt));
}

/** Everything the optional editors show. */
export async function loadOptional(db: Db, actor: Actor | null, memberId: number) {
  const { me, draftId, faq } = await draftFor(db, actor, memberId);
  const layout = await pageLayout(db, actor, memberId);
  const content = Object.fromEntries(layout.map((s) => [s.type, s.content ?? {}]));
  const ids = [
    ...((content.gallery as { items?: { mediaId?: number }[] }).items ?? []).flatMap((i) =>
      i.mediaId ? [i.mediaId] : [],
    ),
    ...((content.certificates as { items?: { mediaId?: number }[] }).items ?? []).flatMap((i) =>
      i.mediaId ? [i.mediaId] : [],
    ),
    ...((content.downloads as { items?: { mediaId?: number }[] }).items ?? []).map((i) => i.mediaId ?? 0),
  ].filter(Boolean);
  const files = ids.length
    ? await db
        .select({
          id: media.id,
          r2Key: media.r2Key,
          kind: media.kind,
          width: media.width,
          alt: media.altText,
        })
        .from(media)
        .where(inArray(media.id, ids))
    : [];
  return {
    layout,
    content,
    files: Object.fromEntries(files.map((f) => [f.id, { alt: f.alt ?? '', kind: f.kind, ...mediaUrls(f) }])),
    faq: faq ?? [],
    social: await db
      .select({ platform: socialLinks.platform, url: socialLinks.url })
      .from(socialLinks)
      .where(eq(socialLinks.profileId, draftId))
      .orderBy(asc(socialLinks.position)),
    testimonials: await db
      .select({
        id: testimonials.id,
        authorName: testimonials.authorName,
        company: testimonials.company,
        quote: testimonials.quote,
        rating: testimonials.rating,
        status: testimonials.status,
      })
      .from(testimonials)
      .where(eq(testimonials.profileId, draftId))
      .orderBy(desc(testimonials.createdAt)),
    galleryLimit: (await getSetting(db, me.chapterId, 'member_page', 'galleryLimit')) as number,
  };
}
