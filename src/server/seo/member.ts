import { clip, fillPattern, fitDescription, fitTitle, plainText } from './meta';

/** The member fields the summary and search snippet use (a subset of the public page data). */
export type MemberSeoInput = {
  name: string;
  businessName: string;
  category: string | null;
  city: string | null;
  designation: string | null;
  tagline: string | null;
  aboutBusiness: string | null;
  foundedYear: number | null;
  yearsExperience: number | null;
  serviceAreas: string[];
  memberSince: number | null;
  meet: { idealClient?: string };
  chapter: { name: string };
};

/** A tagline that repeats the business name or only says "<category> in <city>" adds nothing to a snippet. */
function usefulTagline(d: MemberSeoInput) {
  const t = d.tagline?.replace(/[.\s]+$/, '').trim();
  if (!t) return null;
  const lower = t.toLowerCase();
  if (lower.includes(d.businessName.toLowerCase())) return null;
  if (d.category && lower === `${d.category} in ${d.city || 'Vadodara'}`.toLowerCase()) return null;
  return t;
}

const an = (word: string) => (/^[aeiou]/i.test(word) ? 'an' : 'a');

/**
 * FR-SEO-009: factual summary — who, what, where, since when, for whom — from the profile fields. The
 * member's own summary (editor → Search and sharing) replaces it.
 */
export function autoSummary(d: MemberSeoInput) {
  const city = d.city || 'Vadodara';
  const what = d.category ? `${an(d.category)} ${d.category} business in ${city}` : `a business in ${city}`;
  return [
    `${d.name} ${d.designation ? `is ${d.designation} at` : 'runs'} ${d.businessName}, ${what}.`,
    d.foundedYear
      ? `Founded in ${d.foundedYear}.`
      : d.yearsExperience
        ? `${d.yearsExperience}+ years of experience.`
        : '',
    d.serviceAreas.length ? `Serves ${d.serviceAreas.slice(0, 5).join(', ')}.` : '',
    d.meet.idealClient ? `Works with ${clip(d.meet.idealClient.replace(/[.\s]+$/, ''), 120)}.` : '',
    `Member of ${d.chapter.name}${d.memberSince ? ` since ${d.memberSince}` : ''}.`,
  ]
    .filter(Boolean)
    .join(' ');
}

/**
 * Title (≤ 60) and description (≤ 160) for the member page (FR-SEO-002): the member's own wording when
 * set, else the Super Admin's patterns. Description falls back to the summary when the pattern is thin.
 */
export function memberSeo(
  d: MemberSeoInput,
  own: { seoTitle: string | null; seoDescription: string | null; summary: string | null },
  patterns: { title: string; description: string },
) {
  const vars = {
    business: d.businessName,
    name: d.name,
    category: d.category,
    city: d.city || 'Vadodara',
    chapter: d.chapter.name,
    tagline: usefulTagline(d),
  };
  const summary = own.summary?.trim() || autoSummary(d);
  const fromPattern = fillPattern(patterns.description, vars);
  return {
    summary,
    title: own.seoTitle?.trim() ? clip(own.seoTitle, 60) : fitTitle(patterns.title, vars),
    description: fitDescription(
      own.seoDescription?.trim() ||
        (fromPattern.length >= 70 ? fromPattern : `${fromPattern} ${summary}`.trim()) ||
        plainText(d.aboutBusiness),
    ),
  };
}
