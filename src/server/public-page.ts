import 'server-only';
import { unstable_cache } from 'next/cache';
import type { Metadata } from 'next';
import { getDb } from '@/db';
import { chapterPeople, homeBlocks, publicRoster } from '@/server/services/chapter-home';
import { pageData, type PageData } from '@/server/services/publishing';
import { pageLink, publicOrigin } from '@/server/services/share';
import type { MemberLd } from '@/server/seo/jsonld';

/**
 * Cached published page data (FR-SITE-018, NFR-PERF). Tagged per member and for all member pages, so
 * publishing, slug or status changes (`member-<id>`) and chapter-wide changes (`member-pages`: badges,
 * settings) refresh it. One hour as a safety net.
 */
export const cachedPage = (memberId: number) =>
  unstable_cache(async () => pageData(getDb(), memberId, 'published'), ['member-page', String(memberId)], {
    tags: [`member-${memberId}`, 'member-pages'],
    revalidate: 3600,
  })();

/** Public members for the directory, category pages, search and "other members" (FR-CHAP-003…007). */
export const cachedRoster = (chapterId: number) =>
  unstable_cache(async () => publicRoster(getDb(), chapterId), ['roster', String(chapterId)], {
    tags: ['directory', 'member-pages'],
    revalidate: 3600,
  })();

/** Chapter home blocks + roster + LT/teams, shared by the home, about, leadership, events and contact pages. */
export const cachedChapterSite = (chapterId: number) =>
  unstable_cache(
    async () => {
      const db = getDb();
      const [blocks, roster] = await Promise.all([homeBlocks(db, chapterId), publicRoster(db, chapterId)]);
      return { blocks, roster, people: await chapterPeople(db, chapterId, roster) };
    },
    ['chapter-home', String(chapterId)],
    { tags: ['chapter-home', 'member-pages', 'directory'], revalidate: 3600 },
  )();

/** FR-SEO-002/003: title and description (Settings → SEO patterns or the member's own), canonical, Open Graph. */
export function memberMetadata(d: PageData): Metadata {
  const url = pageLink(d);
  const image = d.cover?.og ?? d.avatar?.url;
  const { title, description } = d.seo;
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: url },
    robots: { index: true, follow: true },
    openGraph: {
      type: 'profile',
      url,
      title,
      description,
      siteName: d.chapter.name,
      images: image ? [{ url: image }] : undefined,
    },
    twitter: { card: image ? 'summary_large_image' : 'summary', title, description },
  };
}

/** Public page data → structured data input (FR-SEO-005). Only fields the page itself shows. */
export function memberLd(d: PageData): MemberLd {
  const origin = publicOrigin();
  const abs = (u: string | null | undefined) => (u ? new URL(u, origin).toString() : null);
  // Current roles (FR-TEAM-009): the badges when shown, else the current "Chapter service" entries.
  const roles = d.badges.length
    ? d.badges.map((b) => b.label.split(' · ')[0] ?? b.label)
    : d.service.filter((s) => s.current).map((s) => s.title);
  return {
    url: pageLink(d),
    origin,
    name: d.name,
    businessName: d.businessName,
    category: d.category,
    categoryUrl: d.categorySlug ? `${origin}/chapter-members/${d.categorySlug}` : null,
    city: d.city,
    designation: d.designation,
    summary: d.seo.summary,
    description: d.seo.description,
    avatar: abs(d.avatar?.url),
    logo: abs(d.logo?.url),
    cover: abs(d.cover?.og),
    phones: d.phones,
    email: d.email,
    address: d.address,
    hours: d.hours,
    serviceAreas: d.serviceAreas,
    languages: d.languages,
    foundedYear: d.foundedYear,
    social: d.social,
    services: d.services,
    faq: d.faq.map((f) => ({ question: f.q, answer: f.a })),
    testimonials: d.testimonials,
    roles,
    chapterName: d.chapter.name,
    updatedAt: new Date(d.updatedAt),
  };
}
