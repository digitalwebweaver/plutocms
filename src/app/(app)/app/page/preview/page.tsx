import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { PreviewScreen } from '@/components/editor/screens';
import { requireArea } from '@/server/auth/session';

export const metadata: Metadata = { title: 'Preview', robots: { index: false } };

export default async function Page() {
  const actor = await requireArea('app');
  if (!actor.memberId) notFound();
  return <PreviewScreen actor={actor} memberId={actor.memberId} base="/app/page" />;
}
