import { and, eq, inArray, isNotNull, like, or } from 'drizzle-orm';
import type { Db } from '@/db';
import { categories, members, profiles, users } from '@/db/schema';
import type { RosterMember } from './chapter-home';
import { slugify } from './slugs';

/**
 * Directory and category pages (FR-CHAP-003/004/005/007). Everything starts from `publicRoster`, so
 * hidden members (unpublished, suspended, deactivated, past grace) never appear anywhere here.
 */

/** FR-CHAP business rule: alphabetical by business name. */
export const byBusiness = (roster: RosterMember[]) =>
  [...roster].sort((a, b) => a.businessName.localeCompare(b.businessName, 'en', { sensitivity: 'base' }));

export type Listing = {
  slug: string;
  category: string;
  categorySlug: string;
  city: string | null;
  members: RosterMember[];
};

/** `/members/<category>` and `/members/<category>-<city>` for every category with a published member. */
export function listings(roster: RosterMember[]): Listing[] {
  const byCat = new Map<string, Listing>();
  const byCity = new Map<string, Listing>();
  for (const m of byBusiness(roster)) {
    if (!m.category || !m.categorySlug) continue;
    const cat = byCat.get(m.categorySlug) ?? {
      slug: m.categorySlug,
      category: m.category,
      categorySlug: m.categorySlug,
      city: null,
      members: [],
    };
    cat.members.push(m);
    byCat.set(m.categorySlug, cat);
    const citySlug = m.city ? slugify(m.city) : '';
    if (!citySlug) continue;
    const key = `${m.categorySlug}-${citySlug}`;
    const city = byCity.get(key) ?? { ...cat, slug: key, city: m.city, members: [] };
    city.members.push(m);
    byCity.set(key, city);
  }
  // Category pages win if a category + city slug ever equals another category's slug.
  const az = (x: Listing, y: Listing) => x.slug.localeCompare(y.slug);
  return [
    ...[...byCat.values()].sort(az),
    ...[...byCity.values()].filter((l) => !byCat.has(l.slug)).sort(az),
  ];
}

export const findListing = (roster: RosterMember[], slug: string) =>
  listings(roster).find((l) => l.slug === slug) ?? null;

/** FR-CHAP-005: up to 6 other members, same category first (fewer when the chapter is smaller). */
export function otherMembers(roster: RosterMember[], memberId: number, max = 6) {
  const self = roster.find((m) => m.id === memberId);
  const others = byBusiness(roster.filter((m) => m.id !== memberId));
  const same = others.filter((m) => self?.categorySlug && m.categorySlug === self.categorySlug);
  return [...same, ...others.filter((m) => !same.includes(m))].slice(0, max);
}

const escapeLike = (s: string) => s.replace(/[\\%_]/g, (c) => `\\${c}`);

/**
 * Directory search (FR-CHAP-003): also matches the tagline and "about the business" text that the cards
 * don't show. Returns ids of public members only; the route limits requests per IP (NFR-SEC-012).
 */
export async function searchMembers(db: Db, chapterId: number, q: string, visibleIds: number[]) {
  const words = q.trim().split(/\s+/).filter(Boolean).slice(0, 5);
  if (!words.length || !visibleIds.length) return [];
  const rows = await db
    .select({ id: members.id })
    .from(members)
    .innerJoin(users, eq(users.id, members.userId))
    .leftJoin(categories, eq(categories.id, members.categoryId))
    .leftJoin(profiles, and(eq(profiles.memberId, members.id), eq(profiles.state, 'published')))
    .where(
      and(
        eq(members.chapterId, chapterId),
        isNotNull(members.publishedAt),
        inArray(members.id, visibleIds),
        ...words.map((w) => {
          const p = `%${escapeLike(w)}%`;
          return or(
            like(users.name, p),
            like(members.businessName, p),
            like(categories.name, p),
            like(members.city, p),
            like(profiles.tagline, p),
            like(profiles.aboutBusiness, p),
          );
        }),
      ),
    );
  return rows.map((r) => r.id);
}
