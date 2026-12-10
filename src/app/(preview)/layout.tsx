import '@/app/globals.css'; // app styles: not loaded on the public site (it has its own, 6D+)
import type { ReactNode } from 'react';

export const dynamic = 'force-dynamic';

/** Bare layout for the draft preview frame (no app shell). */
export default function PreviewLayout({ children }: { children: ReactNode }) {
  return children;
}
