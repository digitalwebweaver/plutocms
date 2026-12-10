import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { VersionsScreen } from '@/components/editor/screens';
import { requireArea } from '@/server/auth/session';

export const metadata: Metadata = { title: 'Version history', robots: { index: false } };

export default async function Page() {
  const actor = await requireArea('app');
  if (!actor.memberId) notFound();
  return <VersionsScreen actor={actor} memberId={actor.memberId} base="/app/page" />;
}
