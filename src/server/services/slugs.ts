import { and, desc, eq, inArray, ne } from 'drizzle-orm';
import type { Db } from '@/db';
import { approvals, members, slugHistory } from '@/db/schema';
import type { Actor } from '@/server/auth/actor';
import { hasPermission, requirePermission } from '@/server/rbac/require';
import { getSetting } from '@/server/settings';
import { audit } from './audit';

/**
 * Page addresses (requirements/05, FR-SLUG-001…008): `<domain>/<slug>`, chosen by the member, approved by
 * the LT, old slugs redirect forever and are never given to someone else. `/m/<id>` always works.
 */

/** FR-SLUG-003 (+ settings approvals.extraReservedWords). */
export const RESERVED = [
  'admin',
  'login',
  'logout',
  'app',
  'lt',
  'api',
  'members',
  'chapter-members',
  'leadership-team',
  'member',
  'event',
  'about-us',
  'contact-us',
  'directory',
  'join',
  'visit',
  'events',
  'about',
  'contact',
  'leadership',
  'gallery',
  'chapter',
  'dev',
  'blog',
  'sitemap',
  'sitemap.xml',
  'robots.txt',
  'llms.txt',
  'm',
  'invite',
  'settings',
  'dashboard',
  'preview',
  'media',
  'offline',
  'forgot-password',
  'reset-password',
  'privacy',
  'terms',
  'help',
  'support',
  'search',
  'static',
  'assets',
  'pwa',
  'brand',
  'templates',
];

export class SlugError extends Error {
  name = 'SlugError';
  constructor(
    message: string,
    readonly suggestions: string[] = [],
  ) {
    super(message);
  }
}

/** FR-SLUG-002: lowercase a–z, 0–9, single hyphens; 3–40 characters. */
export const SLUG_RE = /^(?=.{3,40}$)[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function slugify(text: string) {
  return text
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
    .replace(/-+$/, '');
}

export type SlugCheck =
  | { ok: true; slug: string }
  | {
      ok: false;
      slug: string;
      reason: 'invalid' | 'reserved' | 'taken';
      message: string;
      suggestions: string[];
    };

async function reserved(db: Db, chapterId: number) {
  const extra = (await getSetting(db, chapterId, 'approvals', 'extraReservedWords')) as readonly string[];
  return new Set([...RESERVED, ...extra.map((w) => w.toLowerCase())]);
}

/** Is it free for this member? A member's own old slug can be taken back; nobody else's ever. */
async function isFree(db: Db, chapterId: number, slug: string, memberId: number) {
  const [owner] = await db
    .select({ id: members.id })
    .from(members)
    .where(and(eq(members.chapterId, chapterId), eq(members.slug, slug)));
  if (owner && owner.id !== memberId) return false;
  const [old] = await db
    .select({ memberId: slugHistory.memberId })
    .from(slugHistory)
    .where(eq(slugHistory.oldSlug, slug));
  return !old || old.memberId === memberId;
}

/** Live check while typing (FR-SLUG-002/003), with alternatives when it's taken. */
export async function checkSlug(
  db: Db,
  chapterId: number,
  memberId: number,
  raw: string,
  city?: string | null,
): Promise<SlugCheck> {
  const slug = raw.trim().toLowerCase();
  if (!SLUG_RE.test(slug))
    return {
      ok: false,
      slug,
      reason: 'invalid',
      message: 'Use 3–40 lowercase letters, numbers and single hyphens (no hyphen at the start or end).',
      suggestions: [],
    };
  if ((await reserved(db, chapterId)).has(slug))
    return {
      ok: false,
      slug,
      reason: 'reserved',
      message: 'That address is reserved for the chapter site.',
      suggestions: await suggest(db, chapterId, memberId, slug, city),
    };
  if (!(await isFree(db, chapterId, slug, memberId)))
    return {
      ok: false,
      slug,
      reason: 'taken',
      message: 'That address is taken.',
      suggestions: await suggest(db, chapterId, memberId, slug, city),
    };
  return { ok: true, slug };
}

async function suggest(db: Db, chapterId: number, memberId: number, base: string, city?: string | null) {
  const c = city ? slugify(city) : 'vadodara';
  const candidates = [
    `${base}-${c}`,
    `${base}-${c}-${new Date().getFullYear() % 100}`,
    ...[2, 3, 4].map((n) => `${base}-${n}`),
  ]
    .map((s) => s.slice(0, 40).replace(/-+$/, ''))
    .filter((s) => SLUG_RE.test(s));
  const words = await reserved(db, chapterId);
  const out: string[] = [];
  for (const s of candidates) {
    if (out.length === 3) break;
    if (!words.has(s) && (await isFree(db, chapterId, s, memberId))) out.push(s);
  }
  return out;
}

async function memberRow(db: Db, actor: Actor | null, memberId: number) {
  const me = await requirePermission(db, actor, 'profile.edit.own', { memberId });
  const [m] = await db
    .select({
      id: members.id,
      chapterId: members.chapterId,
      slug: members.slug,
      city: members.city,
      userId: members.userId,
    })
    .from(members)
    .where(and(eq(members.id, memberId), eq(members.chapterId, me.chapterId)));
  if (!m) throw new SlugError('Member not found.');
  return { me, m };
}

/** Cooldown (FR-SLUG-007): days left before the member may change again; 0 = allowed. */
export async function cooldownLeft(db: Db, chapterId: number, memberId: number, now = new Date()) {
  const days = (await getSetting(db, chapterId, 'approvals', 'slugCooldownDays')) as number;
  const [last] = await db
    .select({ at: slugHistory.changedAt })
    .from(slugHistory)
    .where(eq(slugHistory.memberId, memberId))
    .orderBy(desc(slugHistory.changedAt))
    .limit(1);
  if (!last) return 0;
  return Math.max(0, Math.ceil((last.at.getTime() + days * 86_400_000 - now.getTime()) / 86_400_000));
}

/** What /app/profile/slug shows: current, pending request, cooldown, suggestion. */
export async function slugStatus(db: Db, actor: Actor | null, memberId: number, businessName: string) {
  const { m } = await memberRow(db, actor, memberId);
  const [pending] = await db
    .select({ id: approvals.id, payload: approvals.payload, createdAt: approvals.createdAt })
    .from(approvals)
    .where(
      and(eq(approvals.memberId, memberId), eq(approvals.type, 'slug'), eq(approvals.status, 'pending')),
    );
  const suggestion = slugify(businessName);
  const check = suggestion ? await checkSlug(db, m.chapterId, memberId, suggestion, m.city) : null;
  return {
    current: m.slug,
    pending: pending ? String((pending.payload as { slug?: string } | null)?.slug ?? '') : null,
    cooldownDays: m.slug ? await cooldownLeft(db, m.chapterId, memberId) : 0,
    suggestion: check?.ok
      ? suggestion
      : ((check && !check.ok ? check.suggestions[0] : undefined) ?? suggestion),
    city: m.city,
  };
}

/**
 * FR-SLUG-004/007: request a new address. Members' requests wait for LT approval when the setting is on;
 * an LT member changing someone else's address applies it at once (their own still needs another LT).
 * The cooldown applies to members only.
 */
export async function requestSlug(db: Db, actor: Actor | null, memberId: number, raw: string) {
  const { me, m } = await memberRow(db, actor, memberId);
  const check = await checkSlug(db, m.chapterId, memberId, raw, m.city);
  if (!check.ok) throw new SlugError(check.message, check.suggestions);
  if (check.slug === m.slug) throw new SlugError('That’s already your address.');
  const isLt = await hasPermission(db, me, 'profile.edit.any');
  if (!isLt && m.slug) {
    const left = await cooldownLeft(db, m.chapterId, memberId);
    if (left > 0)
      throw new SlugError(`You can change your address again in ${left} ${left === 1 ? 'day' : 'days'}.`);
  }
  const needs = (await getSetting(
    db,
    m.chapterId,
    'approvals',
    m.slug ? 'slugChange' : 'slugNew',
  )) as boolean;
  if (needs && (!isLt || me.memberId === memberId)) {
    // One request at a time: replace a waiting one (by primary key, see publishing.ts).
    const older = (
      await db
        .select({ id: approvals.id })
        .from(approvals)
        .where(
          and(eq(approvals.memberId, memberId), eq(approvals.type, 'slug'), eq(approvals.status, 'pending')),
        )
    ).map((a) => a.id);
    if (older.length)
      await db
        .update(approvals)
        .set({ status: 'rejected', reason: 'Replaced by a newer request', decidedAt: new Date() })
        .where(inArray(approvals.id, older));
    await db.insert(approvals).values({
      chapterId: m.chapterId,
      memberId,
      type: 'slug',
      payload: { slug: check.slug, from: m.slug },
      requestedBy: me.userId,
    });
    await audit(db, {
      chapterId: me.chapterId,
      actorUserId: me.userId,
      action: 'slug.requested',
      targetType: 'member',
      targetId: memberId,
      after: { slug: check.slug, from: m.slug },
    });
    return { status: 'pending' as const, slug: check.slug };
  }
  await applySlug(db, me, memberId, check.slug);
  return { status: 'applied' as const, slug: check.slug };
}

/**
 * Make a slug current (approval or direct LT change). Checked again: the first approved wins. The old slug
 * goes to history and every older entry points straight at the new one, so redirects never chain.
 */
export async function applySlug(db: Db, by: Actor, memberId: number, slug: string) {
  const [m] = await db
    .select({ slug: members.slug, chapterId: members.chapterId, city: members.city })
    .from(members)
    .where(eq(members.id, memberId));
  if (!m) throw new SlugError('Member not found.');
  const check = await checkSlug(db, m.chapterId, memberId, slug, m.city);
  if (!check.ok) throw new SlugError(check.message, check.suggestions);
  try {
    await db.transaction(async (tx) => {
      if (m.slug && m.slug !== slug) {
        const ids = (
          await tx.select({ id: slugHistory.id }).from(slugHistory).where(eq(slugHistory.memberId, memberId))
        ).map((r) => r.id);
        if (ids.length)
          await tx.update(slugHistory).set({ newSlug: slug }).where(inArray(slugHistory.id, ids));
        const [mine] = await tx
          .select({ id: slugHistory.id })
          .from(slugHistory)
          .where(and(eq(slugHistory.oldSlug, m.slug), eq(slugHistory.memberId, memberId)));
        if (mine)
          await tx
            .update(slugHistory)
            .set({ newSlug: slug, changedAt: new Date() })
            .where(eq(slugHistory.id, mine.id));
        else await tx.insert(slugHistory).values({ memberId, oldSlug: m.slug, newSlug: slug });
      }
      // Taking back one of your own old slugs: it's current again, so drop it from history.
      const reclaimed = (
        await tx
          .select({ id: slugHistory.id })
          .from(slugHistory)
          .where(and(eq(slugHistory.oldSlug, slug), eq(slugHistory.memberId, memberId)))
      ).map((r) => r.id);
      if (reclaimed.length) await tx.delete(slugHistory).where(inArray(slugHistory.id, reclaimed));
      await tx.update(members).set({ slug }).where(eq(members.id, memberId));
    });
  } catch (e) {
    const err = e as { code?: string; cause?: { code?: string } };
    if ((err.code ?? err.cause?.code) === 'ER_DUP_ENTRY') throw new SlugError('That address was just taken.');
    throw e;
  }
  await audit(db, {
    chapterId: by.chapterId,
    actorUserId: by.userId,
    action: 'slug.changed',
    targetType: 'member',
    targetId: memberId,
    before: { slug: m.slug },
    after: { slug },
  });
}

/** Public routing: current slug → the member; an old slug → where to 301 (always the current one). */
export async function resolveSlug(db: Db, chapterId: number, raw: string) {
  const slug = raw.toLowerCase();
  if (!SLUG_RE.test(slug)) return null;
  const [m] = await db
    .select({ id: members.id })
    .from(members)
    .where(and(eq(members.chapterId, chapterId), eq(members.slug, slug)));
  if (m) return { memberId: m.id, redirectTo: null };
  const [old] = await db
    .select({ newSlug: slugHistory.newSlug, memberId: slugHistory.memberId })
    .from(slugHistory)
    .innerJoin(members, eq(members.id, slugHistory.memberId))
    .where(
      and(eq(slugHistory.oldSlug, slug), eq(members.chapterId, chapterId), ne(slugHistory.newSlug, slug)),
    );
  return old ? { memberId: old.memberId, redirectTo: old.newSlug } : null;
}
