import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Directory } from '@/components/site/directory';
import { JsonLd } from '@/components/site/json-ld';
import { getChapter } from '@/server/chapter';
import { listJsonLd } from '@/server/seo/jsonld';
import { clip } from '@/server/seo/meta';
import { publicOrigin } from '@/server/services/share';
import { cachedRoster } from '@/server/public-page';
import { findListing, listings } from '@/server/services/directory';

/** FR-CHAP-004: `/members/<category>` and `/members/<category>-<city>`; categories without members → 404. */
type Props = { params: Promise<{ listing: string }> };

async function load(slug: string) {
  const chapter = await getChapter();
  if (!chapter) return null;
  const roster = await cachedRoster(chapter.id);
  const listing = findListing(roster, slug);
  return listing ? { listing, roster, all: listings(roster).filter((l) => !l.city) } : null;
}

const heading = (l: { category: string; city: string | null }) =>
  `${l.category}${l.city ? ` in ${l.city}` : ''}`;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const d = await load((await params).listing);
  if (!d) return { robots: { index: false } };
  const { listing: l } = d;
  return {
    title: { absolute: clip(`${heading(l)} · LVB Pluto members`, 60) },
    description: `${l.members.length} ${l.category.toLowerCase()} business${l.members.length === 1 ? '' : 'es'}${l.city ? ` in ${l.city}` : ''} in the LVB Pluto business networking chapter, Vadodara.`,
    alternates: { canonical: `/chapter-members/${l.slug}` },
  };
}

export default async function ListingPage({ params }: Props) {
  const d = await load((await params).listing);
  if (!d) notFound();
  const { listing: l, all, roster } = d;
  const origin = publicOrigin();
  const crumbs = [
    { label: 'Home', href: '/' },
    { label: 'Members', href: '/chapter-members' },
    ...(l.city
      ? [{ label: l.category, href: `/chapter-members/${l.categorySlug}` }, { label: l.city }]
      : [{ label: l.category }]),
  ];
  return (
    <>
      <JsonLd
        data={listJsonLd({
          url: `${origin}/chapter-members/${l.slug}`,
          name: heading(l),
          crumbs: crumbs.map((c) => ({
            name: c.label,
            url: `${origin}${c.href ?? `/chapter-members/${l.slug}`}`,
          })),
          members: l.members.map((m) => ({
            name: m.name,
            businessName: m.businessName,
            url: `${origin}${m.href}`,
          })),
        })}
      />
      <Directory
        title={
          <>
            {l.category}
            {l.city ? (
              <>
                {' '}
                in <em>{l.city}</em>
              </>
            ) : null}
          </>
        }
        lead={`Members of LVB Pluto working in ${l.category.toLowerCase()}${l.city ? ` in ${l.city}` : ''}.`}
        crumbs={crumbs}
        members={l.members}
        all={roster}
        categories={all}
        active={l.categorySlug}
      />
    </>
  );
}
