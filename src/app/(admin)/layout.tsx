import '@/app/globals.css'; // app styles: not loaded on the public site (it has its own, 6D+)
import type { ReactNode } from 'react';
import { AppShell } from '@/components/app/app-shell';
import { tabsFor } from '@/components/app/nav';
import { roleLabel } from '@/server/auth/actor';
import { requireArea } from '@/server/auth/session';

/**
 * Per request: the area depends on the session, and the strict CSP needs a fresh nonce per
 * response (src/middleware.ts). Guests → /login?next=…, wrong role → 403 (FR-AUTH-008).
 */
export const dynamic = 'force-dynamic';

export default async function Layout({ children }: { children: ReactNode }) {
  const actor = await requireArea('admin');
  const role =
    actor.businessName && !actor.isSuperAdmin
      ? `${roleLabel(actor)} · ${actor.businessName}`
      : roleLabel(actor);
  return (
    <AppShell tabs={tabsFor(actor)} user={{ name: actor.name, role }}>
      {children}
    </AppShell>
  );
}
