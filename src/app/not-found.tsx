import '@/app/globals.css'; // app styles: not loaded on the public site (it has its own, 6D+)
import type { Metadata } from 'next';
import Link from 'next/link';
import { connection } from 'next/server';
import { buttonClass } from '@/components/ui/button';
import { Tile } from '@/components/ui/feedback';
import { en } from '@/lib/strings/en';

export const metadata: Metadata = { title: 'Page not found', robots: { index: false } };

/**
 * Rendered per request (connection()) so it gets a valid CSP nonce under /app, /lt and /admin;
 * a pre-built 404 would have its scripts blocked there. 404s are never cached anyway.
 */
export default async function NotFound() {
  await connection();
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-tint px-6 text-center">
      <Tile icon="search" size="lg" tone="soft" />
      <h1 className="text-[28px] font-extrabold tracking-tight text-ink">{en.errors.notFound}</h1>
      <p className="max-w-sm text-muted">The link may be old, or the page may have moved.</p>
      <Link href="/" className={buttonClass('primary')}>
        Go to the home page
      </Link>
    </main>
  );
}
