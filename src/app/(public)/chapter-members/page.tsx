import type { Metadata } from 'next';
import { Directory } from '@/components/site/directory';
import { JsonLd } from '@/components/site/json-ld';
import { getChapter } from '@/server/chapter';
import { listJsonLd } from '@/server/seo/jsonld';
import { publicOrigin } from '@/server/services/share';
import { cachedRoster } from '@/server/public-page';
import { byBusiness, listings } from '@/server/services/directory';

export const metadata: Metadata = {
  title: { absolute: 'Members · LVB Pluto, Vadodara' },
  description:
    'Every business in the LVB Pluto chapter, Vadodara: who they are, what they do and how to reach them.',
  alternates: { canonical: '/chapter-members' },
};

/** FR-CHAP-003: the member directory (published, visible members only). */
export default async function MembersPage() {
  const chapter = await getChapter();
  const roster = chapter ? await cachedRoster(chapter.id) : [];
  const origin = publicOrigin();
  const members = byBusiness(roster);
  return (
    <>
      <JsonLd
        data={listJsonLd({
          url: `${origin}/chapter-members`,
          name: 'LVB Pluto member directory',
          crumbs: [
            { name: 'Home', url: `${origin}/` },
            { name: 'Members', url: `${origin}/chapter-members` },
          ],
          members: members.map((m) => ({
            name: m.name,
            businessName: m.businessName,
            url: `${origin}${m.href}`,
          })),
        })}
      />
      <Directory
        title={
          <>
            Member <em>directory</em>
          </>
        }
        lead="Every LVB Pluto member and the business they represent. Search by name, business or category and request an introduction."
        crumbs={[{ label: 'Home', href: '/' }, { label: 'Members' }]}
        members={members}
        all={roster}
        categories={listings(roster).filter((l) => !l.city)}
      />
    </>
  );
}
