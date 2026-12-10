import '@/app/globals.css'; // app styles: not loaded on the public site (it has its own, 6D+)
import type { ReactNode } from 'react';

/**
 * Rendered per request: these routes depend on the session, and the strict CSP gives
 * every request a fresh script nonce (src/middleware.ts), which only works on dynamic pages.
 */
export const dynamic = 'force-dynamic';

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
