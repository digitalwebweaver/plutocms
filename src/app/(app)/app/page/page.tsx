import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { PageOverview } from '@/components/editor/screens';
import { requireArea } from '@/server/auth/session';

export const metadata: Metadata = { title: 'My Page', robots: { index: false } };

/** My Page (FR-APP-004): the member's sections. */
export default async function MyPage() {
  const actor = await requireArea('app');
  if (!actor.memberId) notFound();
  return <PageOverview actor={actor} memberId={actor.memberId} base="/app/page" />;
}
