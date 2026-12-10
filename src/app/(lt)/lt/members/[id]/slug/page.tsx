import type { Metadata, Route } from 'next';
import { notFound } from 'next/navigation';
import { SlugScreen } from '@/components/app/slug-screen';
import { getDb } from '@/db';
import { roleLabel } from '@/server/auth/actor';
import { requirePagePermission } from '@/server/auth/session';
import { getMember } from '@/server/services/members';

export const metadata: Metadata = { title: 'Page address', robots: { index: false } };

type Props = { params: Promise<{ id: string }> };

/** FR-SLUG-007: the LT can set an address without the cooldown. */
export default async function LtSlugPage({ params }: Props) {
  const actor = await requirePagePermission('lt', 'profile.edit.any');
  const member = await getMember(getDb(), actor.chapterId, Number((await params).id) || 0);
  if (!member) notFound();
  return (
    <SlugScreen
      actor={actor}
      memberId={member.id}
      businessName={member.businessName}
      back={`/lt/members/${member.id}` as Route}
      banner={`Editing ${member.name} as ${roleLabel(actor)}`}
    />
  );
}
