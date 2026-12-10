import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { SectionScreen } from '@/components/editor/screens';
import { requireArea } from '@/server/auth/session';

export const metadata: Metadata = { title: 'Edit section', robots: { index: false } };

type Props = { params: Promise<{ section: string }> };

export default async function MySection({ params }: Props) {
  const actor = await requireArea('app');
  if (!actor.memberId) notFound();
  const { section } = await params;
  return <SectionScreen actor={actor} memberId={actor.memberId} type={section} base="/app/page" />;
}
