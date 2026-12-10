import type { Metadata } from 'next';
import Link from 'next/link';
import { AuthFrame } from '@/components/app/auth-frame';
import { ChallengeForm } from './challenge-form';

export const metadata: Metadata = { title: 'Two-step verification', robots: { index: false, follow: false } };

type Props = { searchParams: Promise<{ next?: string }> };

/** Second step after the password for accounts with 2FA (FR-AUTH-007). */
export default async function TwoFactorPage({ searchParams }: Props) {
  const { next } = await searchParams;
  return (
    <AuthFrame
      title="Two-step verification"
      subtitle="Enter the 6-digit code from your authenticator app."
      footer={
        <Link href="/login" className="font-semibold text-brand-2 hover:text-brand">
          Back to log in
        </Link>
      }
    >
      <ChallengeForm next={next} />
    </AuthFrame>
  );
}
