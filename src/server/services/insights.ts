import { and, asc, count, countDistinct, desc, eq, gte, inArray, lt, sql } from 'drizzle-orm';
import type { Db } from '@/db';
import { enquiries, members, pageEventDaily, pageEvents, pageEventTypes, users } from '@/db/schema';
import { addDays, todayIn } from '@/lib/format';
import type { Actor } from '@/server/auth/actor';
import { requirePermission } from '@/server/rbac/require';

/**
 * Insights (FR-APP-012) and chapter analytics (FR-LT-006) from first-party `page_events`. Raw events are
 * kept 90 days, which covers every window offered (7/30/90), so screens read them directly; the daily
 * rollup keeps counts after the raw rows are purged.
 */

export const WINDOWS = [7, 30, 90] as const;
export type Window = (typeof WINDOWS)[number];
export const windowOf = (v: unknown): Window => WINDOWS.find((w) => String(w) === String(v)) ?? 30;
type EventType = (typeof pageEventTypes)[number];

/** Start of the window: midnight IST, `days` days back including today. */
const since = (days: number, today = todayIn()) => new Date(`${addDays(today, -(days - 1))}T00:00:00+05:30`);

const zero = () => Object.fromEntries(pageEventTypes.map((t) => [t, 0])) as Record<EventType, number>;

async function totals(db: Db, memberIds: number[] | null, from: Date) {
  const where = and(
    gte(pageEvents.createdAt, from),
    memberIds ? inArray(pageEvents.memberId, memberIds) : undefined,
  );
  const [byType, uniq, refs] = await Promise.all([
    db.select({ type: pageEvents.type, n: count() }).from(pageEvents).where(where).groupBy(pageEvents.type),
    // The visitor hash changes daily, so this is "visitors per day, added up" (no cross-day tracking).
    db
      .select({ n: countDistinct(pageEvents.visitorHash) })
      .from(pageEvents)
      .where(and(where, eq(pageEvents.type, 'view'))),
    db
      .select({ ref: pageEvents.referrerCategory, n: count() })
      .from(pageEvents)
      .where(and(where, eq(pageEvents.type, 'view')))
      .groupBy(pageEvents.referrerCategory),
  ]);
  const t = zero();
  for (const r of byType) t[r.type] = Number(r.n);
  return {
    totals: t,
    visitors: Number(uniq[0]?.n ?? 0),
    referrers: refs
      .map((r) => ({ category: r.ref ?? 'direct', views: Number(r.n) }))
      .sort((a, b) => b.views - a.views),
  };
}

/** A member's own insights (or any member's, for the LT). */
export async function memberInsights(
  db: Db,
  actor: Actor | null,
  memberId: number,
  days: Window,
  today = todayIn(),
) {
  await requirePermission(db, actor, 'analytics.own', { memberId });
  return { days, ...(await totals(db, [memberId], since(days, today))) };
}

/** FR-LT-006: chapter totals, top pages, completeness leaderboard, pages that need work. */
export async function chapterAnalytics(db: Db, actor: Actor | null, days: Window, today = todayIn()) {
  const me = await requirePermission(db, actor, 'analytics.chapter');
  const from = since(days, today);
  const roster = await db
    .select({
      id: members.id,
      name: users.name,
      businessName: members.businessName,
      slug: members.slug,
      status: members.status,
      publishedAt: members.publishedAt,
      completeness: members.completeness,
    })
    .from(members)
    .innerJoin(users, eq(users.id, members.userId))
    .where(and(eq(members.chapterId, me.chapterId), inArray(members.status, ['active', 'on_hold'])))
    .orderBy(asc(members.businessName));
  const ids = roster.map((m) => m.id);
  const [sum, top, enquiryCount] = await Promise.all([
    totals(db, ids.length ? ids : [0], from),
    ids.length
      ? db
          .select({ memberId: pageEvents.memberId, views: count() })
          .from(pageEvents)
          .where(
            and(
              gte(pageEvents.createdAt, from),
              eq(pageEvents.type, 'view'),
              inArray(pageEvents.memberId, ids),
            ),
          )
          .groupBy(pageEvents.memberId)
          .orderBy(desc(count()))
          .limit(10)
      : Promise.resolve([]),
    db
      .select({ n: count() })
      .from(enquiries)
      .where(
        and(
          eq(enquiries.chapterId, me.chapterId),
          eq(enquiries.kind, 'member'),
          gte(enquiries.createdAt, from),
        ),
      ),
  ]);
  const byId = new Map(roster.map((m) => [m.id, m]));
  return {
    days,
    ...sum,
    enquiries: Number(enquiryCount[0]?.n ?? 0),
    topPages: top.flatMap((t) => {
      const m = byId.get(t.memberId);
      return m ? [{ ...m, views: Number(t.views) }] : [];
    }),
    leaderboard: [...roster]
      .sort((a, b) => b.completeness - a.completeness || a.businessName.localeCompare(b.businessName))
      .slice(0, 10),
    // Unpublished first, then the least complete.
    needsWork: roster
      .filter((m) => !m.publishedAt || m.completeness < 100)
      .sort((a, b) => Number(!!a.publishedAt) - Number(!!b.publishedAt) || a.completeness - b.completeness),
  };
}

/* ── analytics.rollup (daily job) ─────────────────────────────────────────────────────────── */

export const RAW_RETENTION_DAYS = 90;
const IST_DAY = sql<string>`DATE(CONVERT_TZ(${pageEvents.createdAt}, '+00:00', '+05:30'))`;

/**
 * Counts per member, IST day and type into `page_event_daily` for the last `back` days (re-running is safe:
 * rows are recomputed), then raw events older than 90 days are deleted.
 */
export async function rollupAnalytics(db: Db, today = todayIn(), back = 7) {
  const from = since(back, today);
  const to = new Date(`${today}T00:00:00+05:30`); // today is still filling up
  const rows = await db
    .select({
      memberId: pageEvents.memberId,
      day: IST_DAY,
      type: pageEvents.type,
      n: count(),
      uniques: countDistinct(pageEvents.visitorHash),
    })
    .from(pageEvents)
    .where(and(gte(pageEvents.createdAt, from), lt(pageEvents.createdAt, to)))
    .groupBy(pageEvents.memberId, IST_DAY, pageEvents.type);
  for (const r of rows)
    await db
      .insert(pageEventDaily)
      .values({
        memberId: r.memberId,
        day: String(r.day),
        type: r.type,
        count: Number(r.n),
        uniques: Number(r.uniques),
      })
      .onDuplicateKeyUpdate({ set: { count: Number(r.n), uniques: Number(r.uniques) } });

  // Purge by primary key in batches (a range DELETE on a secondary index takes gap locks; see 2B notes).
  const cutoff = since(RAW_RETENTION_DAYS, today);
  let purged = 0;
  for (;;) {
    const old = await db
      .select({ id: pageEvents.id })
      .from(pageEvents)
      .where(lt(pageEvents.createdAt, cutoff))
      .limit(1000);
    if (!old.length) break;
    await db.delete(pageEvents).where(
      inArray(
        pageEvents.id,
        old.map((o) => o.id),
      ),
    );
    purged += old.length;
  }
  return { rolledUp: rows.length, purged };
}
