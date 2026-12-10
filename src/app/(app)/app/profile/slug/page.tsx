import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { SlugScreen } from '@/components/app/slug-screen';
import { requireArea } from '@/server/auth/session';

export const metadata: Metadata = { title: 'Page address', robots: { index: false } };

export default async function SlugPage() {
  const actor = await requireArea('app');
  if (!actor.memberId) notFound();
  return (
    <SlugScreen
      actor={actor}
      memberId={actor.memberId}
      businessName={actor.businessName ?? actor.name}
      back="/app/profile"
    />
  );
}
