import type { Metadata } from 'next';
import { AppBar, AppPage } from '@/components/app/app-shell';
import { SecurityPanel } from '@/components/app/security-panel';
import { requireArea } from '@/server/auth/session';

export const metadata: Metadata = { title: 'Security', robots: { index: false } };

type Props = { searchParams: Promise<{ password?: string }> };

export default async function SecurityPage({ searchParams }: Props) {
  const { password } = await searchParams;
  const actor = await requireArea('app');
  return (
    <>
      <AppBar title="Security" back="/app/profile" />
      <AppPage title="Security" subtitle="Keep your account safe.">
        <SecurityPanel actor={actor} passwordChanged={password === 'changed'} path="/app/profile/security" />
      </AppPage>
    </>
  );
}
