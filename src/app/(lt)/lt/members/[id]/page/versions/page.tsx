import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { VersionsScreen } from '@/components/editor/screens';
import { getDb } from '@/db';
import { roleLabel } from '@/server/auth/actor';
import { requirePagePermission } from '@/server/auth/session';
import { getMember } from '@/server/services/members';

export const metadata: Metadata = { title: 'Version history', robots: { index: false } };

type Props = { params: Promise<{ id: string }> };

export default async function Page({ params }: Props) {
  const actor = await requirePagePermission('lt', 'profile.edit.any');
  const member = await getMember(getDb(), actor.chapterId, Number((await params).id) || 0);
  if (!member) notFound();
  return (
    <VersionsScreen
      actor={actor}
      memberId={member.id}
      base={`/lt/members/${member.id}/page`}
      banner={`Editing ${member.name} as ${roleLabel(actor)}`}
    />
  );
}
