import { and, eq } from 'drizzle-orm';
import type { Db } from '@/db';
import { members, users } from '@/db/schema';
import { hiddenAfterGrace } from './reminders';

/**
 * A member whose page may be shown publicly: published, and not suspended or deactivated (those pages are
 * hidden, FR-MEM-006; 3G answers them with 410). Selects only public fields.
 */
export async function publicMember(db: Db, memberId: number, chapterId?: number) {
  const [m] = await db
    .select({
      id: members.id,
      userId: members.userId,
      chapterId: members.chapterId,
      slug: members.slug,
      status: members.status,
      publishedAt: members.publishedAt,
      expiresOn: members.expiresOn,
      name: users.name,
      businessName: members.businessName,
    })
    .from(members)
    .innerJoin(users, eq(users.id, members.userId))
    .where(
      chapterId ? and(eq(members.id, memberId), eq(members.chapterId, chapterId)) : eq(members.id, memberId),
    );
  if (!m || !m.publishedAt || m.status === 'suspended' || m.status === 'deactivated') return null;
  // FR-MSHIP-009: hidden after the grace period when the chapter has auto-hide on (renewing brings it back).
  if (await hiddenAfterGrace(db, m.chapterId, m.expiresOn)) return null;
  return m; // expiresOn is used here only; callers never render it (FR-MSHIP-004 test covers the page)
}
