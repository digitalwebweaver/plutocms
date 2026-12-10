import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { SectionScreen } from '@/components/editor/screens';
import { getDb } from '@/db';
import { roleLabel } from '@/server/auth/actor';
import { requirePagePermission } from '@/server/auth/session';
import { getMember } from '@/server/services/members';

export const metadata: Metadata = { title: 'Edit section', robots: { index: false } };

type Props = { params: Promise<{ id: string; section: string }> };

export default async function LtMemberSection({ params }: Props) {
  const actor = await requirePagePermission('lt', 'profile.edit.any');
  const { id, section } = await params;
  const member = await getMember(getDb(), actor.chapterId, Number(id) || 0);
  if (!member) notFound();
  return (
    <SectionScreen
      actor={actor}
      memberId={member.id}
      type={section}
      base={`/lt/members/${member.id}/page`}
      banner={`Editing ${member.name} as ${roleLabel(actor)}`}
    />
  );
}
