import { and, asc, eq, gte, lte, ne } from 'drizzle-orm';
import type { Db } from '@/db';
import { ltTerms, members, users } from '@/db/schema';
import { getEnv } from '@/lib/env';
import { addDays, daysBetween, formatDate, todayIn } from '@/lib/format';
import { getSetting } from '@/server/settings';
import { ROLE_TITLE } from './lt-terms';
import { notify, type NotificationType } from './notifications';

/**
 * Membership expiry reminders (FR-MSHIP-008, FR-NOTIF-004), run by the daily job. The schedule is worked
 * out from each member's current expiry date on every run, so a renewal re-plans it. Each member gets the
 * reminder for the nearest threshold (30 / 7 / 0 days, from settings) at most once per expiry date; a missed
 * day is caught up the next day. The LT gets one summary per person per day.
 */
export async function sendExpiryReminders(db: Db, chapterId: number, today = todayIn()) {
  const days = [
    ...((await getSetting(db, chapterId, 'membership', 'reminderDays')) as readonly number[]),
  ].sort((a, b) => a - b);
  if (!days.length) return { members: 0, suppressed: 0, already: 0, lt: 0 };
  const max = days.at(-1) ?? 30;
  const origin = getEnv().BETTER_AUTH_URL.replace(/\/$/, '');

  const due = await db
    .select({
      id: members.id,
      userId: members.userId,
      name: users.name,
      business: members.businessName,
      expiresOn: members.expiresOn,
    })
    .from(members)
    .innerJoin(users, eq(users.id, members.userId))
    .where(
      and(
        eq(members.chapterId, chapterId),
        ne(members.status, 'deactivated'),
        gte(members.expiresOn, today),
        lte(members.expiresOn, addDays(today, max)),
      ),
    )
    .orderBy(asc(members.expiresOn));

  // Who to contact to renew: the Treasurer, else the President, else the LT.
  const lt = await db
    .select({ userId: ltTerms.userId, role: ltTerms.role, name: users.name })
    .from(ltTerms)
    .innerJoin(users, eq(users.id, ltTerms.userId))
    .where(and(eq(ltTerms.chapterId, chapterId), lte(ltTerms.startsOn, today), gte(ltTerms.endsOn, today)));
  const lead = lt.find((t) => t.role === 'treasurer') ?? lt.find((t) => t.role === 'president');
  const contact = lead ? `${lead.name}, ${ROLE_TITLE[lead.role]}` : 'your chapter’s leadership team';

  const result = { members: 0, suppressed: 0, already: 0, lt: 0 };
  const digest: { member: string; business: string; expiresOn: string; daysLeft: number; url: string }[] = [];
  for (const m of due) {
    if (!m.expiresOn) continue;
    const daysLeft = daysBetween(today, m.expiresOn);
    const threshold = days.find((d) => d >= daysLeft) ?? max;
    const type: NotificationType = threshold === 0 ? 'expiry_0' : threshold <= 7 ? 'expiry_7' : 'expiry_30';
    const res = await notify(db, {
      type,
      recipientUserId: m.userId,
      chapterId,
      dedupeKey: `expiry:${m.id}:${m.expiresOn}:${threshold}`,
      data: {
        name: m.name.replace(/^Dr\.\s*/, '').split(' ')[0] ?? m.name,
        expiresOn: formatDate(m.expiresOn),
        daysLeft,
        contact,
        urgent: type === 'expiry_7',
        appUrl: `${origin}/app`,
      },
    });
    if (res.status === 'duplicate') {
      result.already++;
      continue;
    }
    if (res.status === 'suppressed') result.suppressed++;
    else result.members++;
    if (res.status === 'queued')
      digest.push({
        member: m.name,
        business: m.business,
        expiresOn: formatDate(m.expiresOn),
        daysLeft,
        url: `${origin}/lt/members/${m.id}?tab=membership`,
      });
  }

  if (digest.length) {
    for (const t of new Map(lt.map((x) => [x.userId, x])).values()) {
      const r = await notify(db, {
        type: 'expiry_lt',
        recipientUserId: t.userId,
        chapterId,
        dedupeKey: `expiry-lt:${t.userId}:${today}`,
        data: {
          name: t.name.split(' ')[0] ?? t.name,
          rows: digest,
          listUrl: `${origin}/lt/membership?filter=30`,
        },
      });
      if (r.status === 'queued') result.lt++;
    }
  }
  return result;
}

/** FR-MSHIP-009: with auto-hide on, a page is hidden once the grace period after expiry has passed. */
export async function hiddenAfterGrace(
  db: Db,
  chapterId: number,
  expiresOn: string | null,
  today = todayIn(),
) {
  if (!expiresOn) return false;
  if (!((await getSetting(db, chapterId, 'membership', 'autoHideAfterGrace')) as boolean)) return false;
  const grace = (await getSetting(db, chapterId, 'membership', 'graceDays')) as number;
  return daysBetween(expiresOn, today) > grace;
}
