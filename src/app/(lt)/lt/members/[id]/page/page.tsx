import type { Metadata, Route } from 'next';
import { notFound } from 'next/navigation';
import { PageOverview } from '@/components/editor/screens';
import { getDb } from '@/db';
import { roleLabel } from '@/server/auth/actor';
import { requirePagePermission } from '@/server/auth/session';
import { getMember } from '@/server/services/members';

export const metadata: Metadata = { title: 'Edit member page', robots: { index: false } };

type Props = { params: Promise<{ id: string }> };

/** FR-APP-017: the LT edits a member's page with the same editor, under a banner. */
export default async function LtMemberPage({ params }: Props) {
  const actor = await requirePagePermission('lt', 'profile.edit.any');
  const member = await getMember(getDb(), actor.chapterId, Number((await params).id) || 0);
  if (!member) notFound();
  return (
    <PageOverview
      actor={actor}
      memberId={member.id}
      base={`/lt/members/${member.id}/page`}
      back={`/lt/members/${member.id}` as Route}
      banner={`Editing ${member.name} as ${roleLabel(actor)}`}
    />
  );
}
