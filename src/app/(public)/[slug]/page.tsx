import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import { MemberPage } from '@/components/site/member/member-page';
import { OtherMembers } from '@/components/site/other-members';
import { getDb } from '@/db';
import { getChapter } from '@/server/chapter';
import { JsonLd } from '@/components/site/json-ld';
import { cachedPage, cachedRoster, memberLd, memberMetadata } from '@/server/public-page';
import { memberJsonLd } from '@/server/seo/jsonld';
import { otherMembers } from '@/server/services/directory';
import { publicMember } from '@/server/services/public-member';
import { resolveSlug } from '@/server/services/slugs';

/**
 * `/<slug>` (FR-SLUG-001/005, FR-SITE-001…019): the member's published page, server-rendered and cached
 * per member. An old slug redirects permanently; hidden or unknown pages answer 404 with a polite page
 * (D59).
 */
type Props = { params: Promise<{ slug: string }> };

async function load(slug: string) {
  const chapter = await getChapter();
  if (!chapter) return null;
  const r = await resolveSlug(getDb(), chapter.id, slug);
  if (!r) return null;
  if (r.redirectTo) permanentRedirect(`/${r.redirectTo}`);
  if (!(await publicMember(getDb(), r.memberId, chapter.id))) return null;
  return cachedPage(r.memberId);
}

/** FR-CHAP-005 / FR-SEO-007: other members (same category first) and previous / next in the directory. */
async function extras(memberId: number) {
  const chapter = await getChapter();
  const roster = chapter ? await cachedRoster(chapter.id) : [];
  const i = roster.findIndex((m) => m.id === memberId);
  const prev = roster[(i - 1 + roster.length) % roster.length];
  const next = roster[(i + 1) % roster.length];
  const prevNext = i >= 0 && roster.length > 1 && prev && next ? { prev, next } : null;
  return { others: otherMembers(roster, memberId), prevNext };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const d = await load((await params).slug);
  return d ? memberMetadata(d) : { robots: { index: false } };
}

export default async function SlugPage({ params }: Props) {
  const d = await load((await params).slug);
  if (!d) notFound();
  const { others, prevNext } = await extras(d.memberId);
  return (
    <main>
      <JsonLd data={memberJsonLd(memberLd(d))} />
      <MemberPage
        data={d}
        track
        prevNext={prevNext}
        crumbs={[
          { label: 'Home', href: '/' },
          { label: 'Members', href: '/chapter-members' },
          ...(d.category && d.categorySlug
            ? [{ label: d.category, href: `/chapter-members/${d.categorySlug}` }]
            : []),
          { label: d.name },
        ]}
      />
      <OtherMembers members={others} category={d.category} />
    </main>
  );
}
