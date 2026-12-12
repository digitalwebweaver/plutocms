import type { Route } from 'next';
import { notFound, redirect } from 'next/navigation';
import { MemberPage } from '@/components/site/member/member-page';
import { getDb } from '@/db';
import { getChapter } from '@/server/chapter';
import { cachedPage } from '@/server/public-page';
import { publicMember } from '@/server/services/public-member';

/** FR-SLUG-006: the permanent short link (QR codes). Forwards to the current slug, or shows the page if none yet. */

type Props = { params: Promise<{ id: string }> };

export default async function ShortLink({ params }: Props) {
  const chapter = await getChapter();
  const m = chapter ? await publicMember(getDb(), Number((await params).id) || 0, chapter.id) : null;
  if (!m) notFound();
  if (m.slug) redirect(`/${m.slug}` as Route);
  const data = await cachedPage(m.id);
  if (!data) notFound();
  return (
    <main>
      <MemberPage
        data={data}
        track
        crumbs={[
          { label: 'Home', href: '/' },
          { label: 'Members', href: '/chapter-members' },
          { label: data.name },
        ]}
      />
    </main>
  );
}
