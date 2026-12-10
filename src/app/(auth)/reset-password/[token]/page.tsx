import type { Metadata } from 'next';
import { AuthFrame } from '@/components/app/auth-frame';
import { getDb } from '@/db';
import { getChapter } from '@/server/chapter';
import { getSetting } from '@/server/settings';
import { ResetForm } from './reset-form';

export const metadata: Metadata = { title: 'Choose a new password', robots: { index: false, follow: false } };

type Props = { params: Promise<{ token: string }> };

/** Token is checked when the form is submitted (Better Auth: single use, 30 minutes). */
export default async function ResetPasswordPage({ params }: Props) {
  const { token } = await params;
  const minLength = await getSetting(getDb(), (await getChapter()).id, 'security', 'passwordMinLength');
  return (
    <AuthFrame title="Choose a new password" subtitle="You’ll be logged out on your other devices.">
      <ResetForm token={token} minLength={minLength} />
    </AuthFrame>
  );
}
