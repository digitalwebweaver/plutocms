import type { Metadata } from 'next';
import Link from 'next/link';
import { AuthFrame } from '@/components/app/auth-frame';
import { ForgotForm } from './forgot-form';

export const metadata: Metadata = { title: 'Reset your password', robots: { index: false, follow: false } };

export default function ForgotPasswordPage() {
  return (
    <AuthFrame
      title="Reset your password"
      subtitle="Enter your email and we’ll send you a link to choose a new password."
      footer={
        <Link href="/login" className="font-semibold text-brand-2 hover:text-brand">
          Back to log in
        </Link>
      }
    >
      <ForgotForm />
    </AuthFrame>
  );
}
