import { and, asc, desc, eq, gte, inArray, lte, ne } from 'drizzle-orm';
import { z } from 'zod';
import type { Db } from '@/db';
import { enquiries, ltTerms, users } from '@/db/schema';
import { getEnv } from '@/lib/env';
import { formatDateTime, todayIn } from '@/lib/format';
import type { Actor } from '@/server/auth/actor';
import { requirePermission } from '@/server/rbac/require';
import { getSetting } from '@/server/settings';
import { audit } from './audit';
import { ROLE_TITLE } from './lt-terms';
import { notify } from './notifications';

/**
 * Visitor and join requests from the chapter site (FR-CHAP-006, FR-LT-004, FR-NOTIF-005). They live in
 * `enquiries` (kind visit/join, no member), so they share the spam rules and the notification path.
 */

export const VISITOR_STATUSES = ['new', 'contacted', 'visited', 'joined', 'closed'] as const;
export type VisitorStatus = (typeof VISITOR_STATUSES)[number];
const KINDS = ['visit', 'join'] as const;

const base = () => getEnv().BETTER_AUTH_URL.replace(/\/$/, '');

/** Current LT people (from LT terms today): the default recipients and the people a request can go to. */
export async function ltPeople(db: Db, chapterId: number, today = todayIn()) {
  const rows = await db
    .select({ userId: users.id, name: users.name, email: users.email, role: ltTerms.role })
    .from(ltTerms)
    .innerJoin(users, eq(users.id, ltTerms.userId))
    .where(
      and(
        eq(ltTerms.chapterId, chapterId),
        lte(ltTerms.startsOn, today),
        gte(ltTerms.endsOn, today),
        ne(users.status, 'deactivated'),
      ),
    )
    .orderBy(asc(users.name));
  const seen = new Set<string>();
  return rows
    .filter((r) => !seen.has(r.userId) && seen.add(r.userId))
    .map((r) => ({ ...r, roleTitle: ROLE_TITLE[r.role] }));
}

/**
 * FR-NOTIF-005 / FR-SET-006: email the configured recipients, or the current LT when none are set.
 * An address that belongs to an account goes through that account (so suppression applies).
 */
export async function notifyVisitorRequest(db: Db, chapterId: number, enquiryId: number) {
  const [e] = await db.select().from(enquiries).where(eq(enquiries.id, enquiryId));
  if (!e) return;
  const configured = ((await getSetting(db, chapterId, 'notifications', 'ltRecipients')) as string[])
    .map((a) => a.trim().toLowerCase())
    .filter(Boolean);
  let targets: { userId: string | null; email?: string }[];
  if (configured.length) {
    const accounts = await db
      .select({ id: users.id, email: users.email })
      .from(users)
      .where(and(eq(users.chapterId, chapterId), inArray(users.email, configured)));
    const byEmail = new Map(accounts.map((a) => [a.email.toLowerCase(), a.id]));
    targets = configured.map((email) => ({ userId: byEmail.get(email) ?? null, email }));
  } else {
    targets = (await ltPeople(db, chapterId)).map((p) => ({ userId: p.userId }));
  }
  const kind = e.kind === 'join' ? 'join' : 'visit';
  const details = [
    `Phone: ${e.phone}`,
    `Email: ${e.email ?? '—'}`,
    `Business: ${e.service ?? '—'}`,
    e.message ? e.message : null,
    `Received: ${formatDateTime(e.createdAt)}`,
  ].filter((x): x is string => !!x);
  for (const t of targets)
    await notify(db, {
      type: 'visitor_enquiry',
      recipientUserId: t.userId,
      toEmail: t.email,
      chapterId,
      dedupeKey: `visitor:${e.id}:${t.userId ?? t.email}`,
      data: {
        kind,
        enquirerName: e.name,
        preview: `${e.name} wants to ${kind === 'join' ? 'join' : 'visit'} the chapter`,
        heading: kind === 'join' ? `${e.name} wants to join` : `${e.name} wants to attend a meeting`,
        paragraphs: [details.join('\n')],
        button: { label: 'Open in the LT inbox', href: `${base()}/lt/visitors/${e.id}` },
        note: 'Sent to the Leadership Team of LVB Pluto. Recipients can be changed in settings.',
      },
    });
}

/* ── LT inbox (FR-LT-004) ──────────────────────────────────────────────────────────────────── */

const cols = {
  id: enquiries.id,
  kind: enquiries.kind,
  name: enquiries.name,
  phone: enquiries.phone,
  email: enquiries.email,
  business: enquiries.service,
  message: enquiries.message,
  status: enquiries.status,
  assignedTo: enquiries.assignedTo,
  notes: enquiries.notes,
  sourceUrl: enquiries.sourceUrl,
  createdAt: enquiries.createdAt,
  updatedAt: enquiries.updatedAt,
};

export async function listVisitors(
  db: Db,
  actor: Actor | null,
  filter: { status?: string; kind?: string } = {},
) {
  const me = await requirePermission(db, actor, 'enquiry.visitor.manage');
  const status = VISITOR_STATUSES.find((s) => s === filter.status);
  const kind = KINDS.find((k) => k === filter.kind);
  const rows = await db
    .select({ ...cols, assignee: users.name })
    .from(enquiries)
    .leftJoin(users, eq(users.id, enquiries.assignedTo))
    .where(
      and(
        eq(enquiries.chapterId, me.chapterId),
        kind ? eq(enquiries.kind, kind) : inArray(enquiries.kind, [...KINDS]),
        status ? eq(enquiries.status, status) : undefined,
      ),
    )
    .orderBy(desc(enquiries.createdAt))
    .limit(200);
  return rows;
}

export async function newVisitorCount(db: Db, chapterId: number) {
  const rows = await db
    .select({ id: enquiries.id })
    .from(enquiries)
    .where(
      and(
        eq(enquiries.chapterId, chapterId),
        inArray(enquiries.kind, [...KINDS]),
        eq(enquiries.status, 'new'),
      ),
    );
  return rows.length;
}

export async function getVisitor(db: Db, actor: Actor | null, id: number) {
  const me = await requirePermission(db, actor, 'enquiry.visitor.manage');
  const [row] = await db
    .select(cols)
    .from(enquiries)
    .where(
      and(eq(enquiries.id, id), eq(enquiries.chapterId, me.chapterId), inArray(enquiries.kind, [...KINDS])),
    );
  return row ? { ...row, people: await ltPeople(db, me.chapterId) } : null;
}

export const visitorUpdate = z.object({
  status: z.enum(VISITOR_STATUSES, 'Choose a status'),
  assignedTo: z
    .string()
    .trim()
    .max(64)
    .optional()
    .transform((v) => v || null),
  notes: z
    .string()
    .trim()
    .max(4000, 'Keep notes under 4000 characters')
    .optional()
    .transform((v) => v || null),
});

export class VisitorError extends Error {
  constructor(
    message: string,
    public field?: string,
  ) {
    super(message);
  }
}

/** Status, assignee (a current LT person) and notes; every change is audited. */
export async function updateVisitor(db: Db, actor: Actor | null, id: number, raw: unknown) {
  const me = await requirePermission(db, actor, 'enquiry.visitor.manage');
  const input = visitorUpdate.parse(raw);
  const before = await getVisitor(db, me, id);
  if (!before) throw new VisitorError('This request no longer exists.');
  if (
    input.assignedTo &&
    input.assignedTo !== before.assignedTo &&
    !before.people.some((p) => p.userId === input.assignedTo)
  )
    throw new VisitorError('Choose someone from the current Leadership Team.', 'assignedTo');
  await db
    .update(enquiries)
    .set({ status: input.status, assignedTo: input.assignedTo, notes: input.notes })
    .where(eq(enquiries.id, id));
  await audit(db, {
    chapterId: me.chapterId,
    actorUserId: me.userId,
    action: 'visitor.updated',
    targetType: 'enquiry',
    targetId: id,
    before: { status: before.status, assignedTo: before.assignedTo, notes: before.notes },
    after: input,
  });
}
