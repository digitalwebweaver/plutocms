import type { Metadata } from 'next';
import { AppBar, AppPage } from '@/components/app/app-shell';
import { LogoutButton } from '@/components/app/logout-button';
import { SecurityPanel } from '@/components/app/security-panel';
import { requireArea } from '@/server/auth/session';

export const metadata: Metadata = { title: 'Profile', robots: { index: false } };

/** Super Admin profile: account security (Super Admin may have no member record, so not under /app). */
type Props = { searchParams: Promise<{ password?: string }> };

export default async function AdminProfilePage({ searchParams }: Props) {
  const { password } = await searchParams;
  const actor = await requireArea('admin');
  return (
    <>
      <AppBar title="Profile" actions={<LogoutButton />} />
      <AppPage title={actor.name} subtitle={`Super Admin · ${actor.email}`}>
        <SecurityPanel actor={actor} passwordChanged={password === 'changed'} path="/admin/profile" />
      </AppPage>
    </>
  );
}
