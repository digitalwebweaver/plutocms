import '@/app/globals.css'; // app styles: not loaded on the public site (it has its own, 6D+)
import type { Metadata } from 'next';
import Link from 'next/link';
import { connection } from 'next/server';
import { buttonClass } from '@/components/ui/button';
import { Tile } from '@/components/ui/feedback';
import { en } from '@/lib/strings/en';
import { roleHome } from '@/server/auth/actor';
import { getCurrentActor } from '@/server/auth/session';

export const metadata: Metadata = { title: 'No access', robots: { index: false } };

/** HTTP 403 page for forbidden() (FR-AUTH-008: a member opening /lt). */
export default async function Forbidden() {
  await connection();
  const actor = await getCurrentActor();
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-tint px-6 text-center">
      <Tile icon="lock" size="lg" tone="soft" />
      <h1 className="text-[28px] font-extrabold tracking-tight text-ink">{en.errors.forbidden}</h1>
      <p className="max-w-sm text-muted">
        This area is for a different role. If you think you should have access, ask your chapter’s LT.
      </p>
      <Link href={actor ? roleHome(actor) : '/login'} className={buttonClass('primary')}>
        {actor ? 'Go to my dashboard' : 'Log in'}
      </Link>
    </main>
  );
}
