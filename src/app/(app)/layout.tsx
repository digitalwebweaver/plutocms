import '@/app/globals.css'; // app styles: not loaded on the public site (it has its own, 6D+)
import type { ReactNode } from 'react';
import { AppShell } from '@/components/app/app-shell';
import { tabsFor } from '@/components/app/nav';
import { roleLabel } from '@/server/auth/actor';
import { requireArea } from '@/server/auth/session';
import { getDb } from '@/db';
import { newEnquiryCount } from '@/server/services/enquiries';

/**
 * Per request: the area depends on the session, and the strict CSP needs a fresh nonce per
 * response (src/middleware.ts). Guests → /login?next=…, wrong role → 403 (FR-AUTH-008).
 */
export const dynamic = 'force-dynamic';

export default async function Layout({ children }: { children: ReactNode }) {
  const actor = await requireArea('app');
  // Badge on the Enquiries tab (plan/11 §3).
  const newCount = actor.memberId ? await newEnquiryCount(getDb(), actor.memberId) : 0;
  const role =
    actor.businessName && !actor.isSuperAdmin
      ? `${roleLabel(actor)} · ${actor.businessName}`
      : roleLabel(actor);
  return (
    <AppShell
      tabs={tabsFor(actor).map((t) => (t.href === '/app/enquiries' ? { ...t, badge: newCount } : t))}
      user={{ name: actor.name, role }}
    >
      {children}
    </AppShell>
  );
}
