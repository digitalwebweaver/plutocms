import { asc, eq } from 'drizzle-orm';
import type { Db } from '@/db';
import { chapters } from '@/db/schema';

export type Chapter = typeof chapters.$inferSelect;

/**
 * Chapter for a request host (plan/04 tenancy). Single chapter today: when no domain matches
 * (localhost, a LAN IP, staging), the first chapter is used.
 */
export async function findChapterForHost(db: Db, host: string | null): Promise<Chapter> {
  const domain = (host ?? '').split(':')[0]?.toLowerCase() ?? '';
  const [match] = domain ? await db.select().from(chapters).where(eq(chapters.domain, domain)) : [];
  if (match) return match;
  const [first] = await db.select().from(chapters).orderBy(asc(chapters.id)).limit(1);
  if (!first) throw new Error('No chapter found: run `pnpm db:seed`');
  return first;
}
