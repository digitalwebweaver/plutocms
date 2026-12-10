import { and, asc, eq, sql } from 'drizzle-orm';
import sanitizeHtml from 'sanitize-html';
import { z } from 'zod';
import type { Db } from '@/db';
import { categories, media, members, profiles, services, users } from '@/db/schema';
import { normalizePhone } from '@/lib/format';
import type { Actor } from '@/server/auth/actor';
import { requirePermission } from '@/server/rbac/require';
import { audit } from './audit';
import { MediaError, mediaUrls } from './media';
import { ltEdited } from './events';
import { draftHeroImages } from './profiles';

/**
 * Section editor for the member page (FR-APP-004, FR-SITE-001…016). Every save writes the draft profile;
 * 3E publishes it. Content lives in the profile's typed columns and the services table, validated by one
 * Zod schema per section, so the public page and structured data read plain columns (D46).
 */

export class EditorError extends Error {
  name = 'EditorError';
  constructor(
    message: string,
    readonly field?: string,
  ) {
    super(message);
  }
}

/** Rich text allow-list (requirements/03 business rules): paragraphs, bold, italic, lists, safe links. */
export function sanitizeRich(html: string) {
  const clean = sanitizeHtml(html, {
    allowedTags: ['p', 'br', 'strong', 'em', 'ul', 'ol', 'li', 'a'],
    allowedAttributes: { a: ['href', 'rel', 'target'] },
    allowedSchemes: ['http', 'https', 'mailto', 'tel'],
    transformTags: {
      b: 'strong',
      i: 'em',
      div: 'p',
      h1: 'p',
      h2: 'p',
      h3: 'p',
      a: sanitizeHtml.simpleTransform('a', { rel: 'nofollow noopener', target: '_blank' }),
    },
    exclusiveFilter: (f) => (f.tag === 'p' || f.tag === 'li') && !f.text.trim() && !f.mediaChildren.length,
  }).trim();
  return clean === '<p></p>' ? '' : clean;
}

const text = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Keep it under ${max} characters`)
    .optional()
    .transform((v) => v || null);
const rich = (max: number) =>
  z
    .string()
    .max(max * 3)
    .optional()
    .transform((v) => (v ? sanitizeRich(v) : null))
    .refine((v) => !v || v.length <= max * 1.5, `Keep it under about ${max} characters`);
const url = z
  .string()
  .trim()
  .max(500)
  .optional()
  .transform((v) => v || undefined)
  .refine((v) => !v || /^https:\/\/[^\s]+\.[^\s]+$/.test(v), 'Use a full https:// link');
const list = z
  .array(z.string().trim().min(1).max(40))
  .max(20, 'Up to 20')
  .default([])
  .transform((a) => [...new Set(a)]);
const year = (min: number) =>
  z.coerce
    .number()
    .int()
    .min(min)
    .max(new Date().getFullYear())
    .optional()
    .or(z.literal('').transform(() => undefined))
    .transform((v) => v ?? null);

export const SECTION_SCHEMAS = {
  hero: z.object({
    designation: text(120),
    tagline: text(160),
    /** One of the chapter palette's colours (checked again when the page renders). */
    themeAccent: z
      .string()
      .regex(/^#[0-9a-fA-F]{6}$/)
      .nullable()
      .optional()
      .transform((v) => v ?? null),
  }),
  quick_actions: z.object({
    phones: z
      .array(
        z.object({
          number: z
            .string()
            .trim()
            .transform((v, ctx) => {
              const e = normalizePhone(v);
              if (!e) ctx.addIssue({ code: 'custom', message: 'Enter a valid mobile or landline number' });
              return e ?? '';
            }),
          label: z.string().trim().max(30).optional(),
          public: z.boolean().default(true),
          whatsapp: z.boolean().default(false),
        }),
      )
      .max(3, 'Up to 3 numbers'),
    email: z
      .email('Enter a valid email address')
      .trim()
      .toLowerCase()
      .max(255)
      .optional()
      .or(z.literal('').transform(() => undefined)),
    emailPublic: z.boolean().default(false),
    bookingUrl: url,
  }),
  about_business: z.object({
    aboutBusiness: rich(3000),
    foundedYear: year(1900),
    teamSize: text(40),
    serviceAreas: list,
    languages: list,
  }),
  about_member: z.object({
    aboutMember: rich(2000),
    yearsExperience: z.coerce
      .number()
      .int()
      .min(0)
      .max(70)
      .optional()
      .or(z.literal('').transform(() => undefined))
      .transform((v) => v ?? null),
    qualifications: text(500),
  }),
  contact: z.object({
    address: z.object({
      line1: text(160),
      line2: text(160),
      area: text(80),
      city: text(80),
      state: text(80),
      pincode: z
        .string()
        .trim()
        .optional()
        .refine((v) => !v || /^\d{6}$/.test(v), 'PIN code is 6 digits')
        .transform((v) => v || null),
      mapUrl: url,
    }),
    hours: z
      .array(
        z
          .object({
            day: z.number().int().min(0).max(6),
            open: z.string().regex(/^\d{2}:\d{2}$/),
            close: z.string().regex(/^\d{2}:\d{2}$/),
            closed: z.boolean().default(false),
          })
          .refine((h) => h.closed || h.open < h.close, {
            message: 'Closing time must be after opening time',
          }),
      )
      .max(7),
  }),
  /** FR-SEO-002/009: the member's own search title, description and summary (empty = automatic). */
  seo: z.object({
    summary: text(600),
    seoTitle: text(60),
    seoDescription: text(160),
  }),
} as const;

export type SectionType = keyof typeof SECTION_SCHEMAS | 'services';

/** Required sections in page order (FR-SITE-001); 3D adds the optional ones. */
export const CORE_SECTIONS: { type: SectionType; title: string; icon: string; blurb: string }[] = [
  { type: 'hero', title: 'Hero', icon: 'user', blurb: 'Photo, logo, cover, designation and tagline' },
  {
    type: 'quick_actions',
    title: 'Quick actions',
    icon: 'phone',
    blurb: 'Call, WhatsApp, email and booking buttons',
  },
  {
    type: 'about_business',
    title: 'About the business',
    icon: 'briefcase',
    blurb: 'Your story, founding year, team, areas',
  },
  { type: 'about_member', title: 'About you', icon: 'award', blurb: 'Bio, experience and qualifications' },
  {
    type: 'services',
    title: 'Products and services',
    icon: 'box',
    blurb: 'At least one, with photo and price',
  },
  {
    type: 'contact',
    title: 'Contact and location',
    icon: 'pin',
    blurb: 'Address, map link and business hours',
  },
];

async function draftFor(db: Db, actor: Actor | null, memberId: number) {
  const me = await requirePermission(db, actor, 'profile.edit.own', { memberId });
  const [row] = await db
    .select({ profile: profiles, chapterId: members.chapterId })
    .from(profiles)
    .innerJoin(members, eq(members.id, profiles.memberId))
    .where(and(eq(profiles.memberId, memberId), eq(profiles.state, 'draft')));
  if (!row || row.chapterId !== me.chapterId) throw new EditorError('Page not found.');
  return { me, draft: row.profile };
}

/** Everything the editor screens show for one member's draft. */
export async function loadEditor(db: Db, actor: Actor | null, memberId: number) {
  const { me, draft } = await draftFor(db, actor, memberId);
  const [identity] = await db
    .select({
      userId: members.userId,
      name: users.name,
      businessName: members.businessName,
      category: categories.name,
      city: members.city,
      registeredOn: members.registeredOn,
      slug: members.slug,
    })
    .from(members)
    .innerJoin(users, eq(users.id, members.userId))
    .leftJoin(categories, eq(categories.id, members.categoryId))
    .where(eq(members.id, memberId));
  const rows = await db
    .select({
      id: services.id,
      title: services.title,
      description: services.description,
      priceText: services.priceText,
      imageMediaId: services.imageMediaId,
      r2Key: media.r2Key,
      width: media.width,
      alt: media.altText,
    })
    .from(services)
    .leftJoin(media, eq(media.id, services.imageMediaId))
    .where(eq(services.profileId, draft.id))
    .orderBy(asc(services.position), asc(services.id));
  const svc = rows.map(({ r2Key, width, alt, ...s }) => ({
    ...s,
    image: r2Key ? { alt: alt ?? '', ...mediaUrls({ r2Key, kind: 'service', width }) } : null,
  }));
  const hero = await draftHeroImages(db, memberId);
  const done: Record<SectionType, boolean> = {
    hero: !!(hero.avatar && (draft.designation || draft.tagline)),
    quick_actions: !!(
      draft.contact?.phones?.some((p) => p.public) ||
      (draft.contact?.email && draft.contact.emailPublic)
    ),
    about_business: (draft.aboutBusiness?.replace(/<[^>]+>/g, '').trim().length ?? 0) >= 50,
    about_member: (draft.aboutMember?.replace(/<[^>]+>/g, '').trim().length ?? 0) >= 30,
    services: svc.length > 0,
    contact: !!(draft.address?.line1 && draft.address.city),
    seo: true, // optional: the automatic title, description and summary are always there
  };
  return {
    memberId,
    editingOther: me.memberId !== memberId,
    identity: identity ?? {
      userId: '',
      name: '',
      businessName: '',
      category: null,
      city: null,
      registeredOn: null,
      slug: null,
    },
    draft,
    hero,
    services: svc,
    done,
  };
}

/** Columns each section writes (so the audit "before" is exactly what changed). */
function toColumns(type: keyof typeof SECTION_SCHEMAS, data: Record<string, unknown>) {
  if (type === 'quick_actions') {
    const d = data as z.infer<(typeof SECTION_SCHEMAS)['quick_actions']>;
    return {
      contact: { phones: d.phones, email: d.email, emailPublic: d.emailPublic, bookingUrl: d.bookingUrl },
    };
  }
  return data as Partial<typeof profiles.$inferInsert>;
}

/**
 * Save one section of the draft (auto-save). LT edits of someone else's page are audited with before/after
 * (FR-APP-017, FR-LT-010); a member's own saves aren't, to keep the log readable.
 */
export async function saveSection(
  db: Db,
  actor: Actor | null,
  memberId: number,
  type: keyof typeof SECTION_SCHEMAS,
  raw: unknown,
) {
  if (!Object.hasOwn(SECTION_SCHEMAS, type)) throw new EditorError('Unknown section.');
  const { me, draft } = await draftFor(db, actor, memberId);
  const data = SECTION_SCHEMAS[type].parse(raw) as Record<string, unknown>;
  const cols = toColumns(type, data);
  await db.update(profiles).set(cols).where(eq(profiles.id, draft.id));
  if (me.memberId !== memberId) {
    const before = Object.fromEntries(
      Object.keys(cols).map((k) => [k, draft[k as keyof typeof draft] ?? null]),
    );
    await audit(db, {
      chapterId: me.chapterId,
      actorUserId: me.userId,
      action: 'profile.section_edited',
      targetType: 'member',
      targetId: memberId,
      before: { section: type, ...before },
      after: { section: type, ...cols },
    });
    await ltEdited(db, me, memberId);
  }
  return data;
}

const serviceInput = z.object({
  title: z.string().trim().min(2, 'Give it a name').max(120),
  description: z
    .string()
    .trim()
    .max(600, 'Keep it under 600 characters')
    .optional()
    .transform((v) => v || null),
  priceText: z
    .string()
    .trim()
    .max(60)
    .optional()
    .transform((v) => v || null),
  imageMediaId: z.number().int().positive().nullable().optional(),
});

async function serviceInDraft(db: Db, draftId: number, serviceId: number) {
  const [s] = await db
    .select()
    .from(services)
    .where(and(eq(services.id, serviceId), eq(services.profileId, draftId)));
  if (!s) throw new EditorError('Service not found.');
  return s;
}

async function checkServiceImage(db: Db, memberId: number, mediaId: number | null | undefined) {
  if (!mediaId) return;
  const [m] = await db
    .select({ kind: media.kind, owner: media.ownerMemberId })
    .from(media)
    .where(eq(media.id, mediaId));
  if (!m || m.owner !== memberId || m.kind !== 'service')
    throw new MediaError('That image can’t be used here.');
}

async function auditOther(
  db: Db,
  me: Actor,
  memberId: number,
  action: string,
  before: unknown,
  after: unknown,
) {
  if (me.memberId === memberId) return;
  await audit(db, {
    chapterId: me.chapterId,
    actorUserId: me.userId,
    action,
    targetType: 'member',
    targetId: memberId,
    before: before as Record<string, unknown> | null,
    after: after as Record<string, unknown> | null,
  });
  await ltEdited(db, me, memberId);
}

/** FR-SITE-007: products and services cards. */
export async function saveService(
  db: Db,
  actor: Actor | null,
  memberId: number,
  serviceId: number | null,
  raw: unknown,
) {
  const { me, draft } = await draftFor(db, actor, memberId);
  const input = serviceInput.parse(raw);
  await checkServiceImage(db, memberId, input.imageMediaId);
  if (serviceId) {
    const before = await serviceInDraft(db, draft.id, serviceId);
    await db.update(services).set(input).where(eq(services.id, serviceId));
    await auditOther(db, me, memberId, 'profile.service_edited', before, input);
    return serviceId;
  }
  const [count] = await db
    .select({ n: sql<number>`COUNT(*)`, max: sql<number>`COALESCE(MAX(${services.position}), -1)` })
    .from(services)
    .where(eq(services.profileId, draft.id));
  if (Number(count?.n ?? 0) >= 30) throw new EditorError('Up to 30 products and services.');
  const [res] = await db
    .insert(services)
    .values({ profileId: draft.id, ...input, position: Number(count?.max ?? -1) + 1 });
  await auditOther(db, me, memberId, 'profile.service_added', null, input);
  return res.insertId;
}

export async function deleteService(db: Db, actor: Actor | null, memberId: number, serviceId: number) {
  const { me, draft } = await draftFor(db, actor, memberId);
  const before = await serviceInDraft(db, draft.id, serviceId);
  await db.delete(services).where(eq(services.id, serviceId));
  await auditOther(db, me, memberId, 'profile.service_deleted', before, null);
}

/** FR-APP-010: reorder by swapping with the neighbour (positions renumbered). */
export async function moveService(
  db: Db,
  actor: Actor | null,
  memberId: number,
  serviceId: number,
  dir: 'up' | 'down',
) {
  const { draft } = await draftFor(db, actor, memberId);
  const ids = (
    await db
      .select({ id: services.id })
      .from(services)
      .where(eq(services.profileId, draft.id))
      .orderBy(asc(services.position), asc(services.id))
  ).map((s) => s.id);
  const i = ids.indexOf(serviceId);
  if (i < 0) throw new EditorError('Service not found.');
  const j = dir === 'up' ? i - 1 : i + 1;
  if (j < 0 || j >= ids.length) return;
  [ids[i], ids[j]] = [ids[j] as number, ids[i] as number];
  await db.transaction(async (tx) => {
    for (const [position, id] of ids.entries())
      await tx.update(services).set({ position }).where(eq(services.id, id));
  });
}
