import { createHash } from 'node:crypto';
import { and, count, desc, eq, gte } from 'drizzle-orm';
import { z } from 'zod';
import type { Db } from '@/db';
import { enquiries, members } from '@/db/schema';
import { getEnv } from '@/lib/env';
import { formatDateTime, normalizePhone } from '@/lib/format';
import { hit } from '@/lib/rate-limit';
import type { Actor } from '@/server/auth/actor';
import { requirePermission } from '@/server/rbac/require';
import { getSetting } from '@/server/settings';
import { audit } from './audit';
import { notify } from './notifications';
import { enquiryPush } from './events';
import { publicMember } from './public-member';
import { notifyVisitorRequest } from './visitors';

/**
 * Enquiries from member pages (FR-NOTIF-001/003, FR-APP-014). No third-party CAPTCHA (FR-AUTH-013):
 * a honeypot, a minimum fill time, 5 per network per hour, and duplicates within 10 minutes are folded.
 * The visitor's IP is never stored, only a salted hash (NFR-COMP-003).
 */

export const ENQUIRY_LIMIT = { windowSeconds: 3600 };
export const MIN_FILL_MS = 3000;
/** FR-SET-010: enquiries per person per hour (Settings → Security; default 5). */
const perHour = (db: Db, chapterId: number) =>
  getSetting(db, chapterId, 'security', 'publicFormLimitPerHour') as Promise<number>;
const DUP_WINDOW_MS = 10 * 60 * 1000;

export const MEMBER_STATUSES = ['new', 'contacted', 'converted'] as const;
export type LeadStatus = (typeof MEMBER_STATUSES)[number];

export const enquiryInput = z.object({
  memberId: z.number().int().positive(),
  name: z.string().trim().min(2, 'Enter your name').max(120),
  phone: z
    .string()
    .trim()
    .transform((v, ctx) => {
      const e = normalizePhone(v);
      if (!e) ctx.addIssue({ code: 'custom', message: 'Enter a valid phone number' });
      return e ?? '';
    }),
  email: z
    .email('Enter a valid email address')
    .trim()
    .toLowerCase()
    .max(255)
    .optional()
    .or(z.literal('').transform(() => undefined)),
  message: z.string().trim().min(5, 'Write a short message').max(1000, 'Keep it under 1,000 characters'),
  service: z
    .string()
    .trim()
    .max(160)
    .optional()
    .transform((v) => v || null),
  /** Honeypot: people never see or fill it. */
  website: z.string().optional(),
  /** When the form was rendered (ms); bots submit instantly. */
  startedAt: z.number().int().optional(),
});

export const ipHash = (ip: string) =>
  createHash('sha256').update(`${ip}|enquiry|${getEnv().BETTER_AUTH_SECRET}`).digest('hex');

export type SubmitResult =
  | { status: 'created'; id: number }
  | { status: 'duplicate'; id: number }
  | { status: 'dropped' }
  | { status: 'limited'; retryAfterSeconds: number }
  | { status: 'unavailable' };

/** Visitor submits the form. Spam is dropped silently (the visitor still sees "sent"). */
export async function submitEnquiry(
  db: Db,
  raw: unknown,
  ctx: { ip: string; chapterId: number; sourceUrl?: string | null; now?: number },
): Promise<SubmitResult> {
  const input = enquiryInput.parse(raw);
  const now = ctx.now ?? Date.now();
  if (input.website || (input.startedAt && now - input.startedAt < MIN_FILL_MS)) return { status: 'dropped' };

  const member = await publicMember(db, input.memberId, ctx.chapterId);
  if (!member) return { status: 'unavailable' };

  const hash = ipHash(ctx.ip);
  const limit = await hit(`enquiry:${hash}`, await perHour(db, ctx.chapterId), ENQUIRY_LIMIT.windowSeconds);
  if (!limit.allowed) return { status: 'limited', retryAfterSeconds: limit.retryAfterSeconds };

  const [dup] = await db
    .select({ id: enquiries.id })
    .from(enquiries)
    .where(
      and(
        eq(enquiries.memberId, member.id),
        eq(enquiries.phone, input.phone),
        gte(enquiries.createdAt, new Date(now - DUP_WINDOW_MS)),
      ),
    )
    .limit(1);
  if (dup) return { status: 'duplicate', id: dup.id };

  const [res] = await db.insert(enquiries).values({
    chapterId: ctx.chapterId,
    memberId: member.id,
    kind: 'member',
    name: input.name,
    phone: input.phone,
    email: input.email ?? null,
    message: input.message,
    service: input.service,
    sourceUrl: ctx.sourceUrl?.slice(0, 500) ?? null,
    ipHash: hash,
  });
  // FR-NOTIF-002/003: saved first, then the email is queued (suppression and logging in notify()).
  await notify(db, {
    type: 'enquiry',
    recipientUserId: member.userId,
    chapterId: ctx.chapterId,
    data: {
      memberFirst: member.name.replace(/^Dr\.\s*/, '').split(' ')[0] ?? member.name,
      enquirerName: input.name,
      phone: input.phone,
      email: input.email ?? null,
      service: input.service,
      message: input.message,
      time: formatDateTime(new Date(now)),
      pageUrl: ctx.sourceUrl?.slice(0, 500) ?? null,
      inboxUrl: `${getEnv().BETTER_AUTH_URL.replace(/\/$/, '')}/app/enquiries/${res.insertId}`,
    },
  });
  await enquiryPush(db, member.userId, res.insertId, input.name);
  return { status: 'created', id: res.insertId };
}

async function memberInChapter(db: Db, actor: Actor | null, memberId: number) {
  const me = await requirePermission(db, actor, 'enquiry.member.own', { memberId });
  const [m] = await db
    .select({ id: members.id })
    .from(members)
    .where(and(eq(members.id, memberId), eq(members.chapterId, me.chapterId)));
  if (!m) throw new EnquiryError('Member not found.');
  return me;
}

export class EnquiryError extends Error {
  name = 'EnquiryError';
}

/** Inbox (FR-APP-014), newest first. */
export async function listEnquiries(db: Db, actor: Actor | null, memberId: number, status?: LeadStatus) {
  await memberInChapter(db, actor, memberId);
  const where = [eq(enquiries.memberId, memberId), eq(enquiries.kind, 'member')];
  if (status) where.push(eq(enquiries.status, status));
  return db
    .select({
      id: enquiries.id,
      name: enquiries.name,
      service: enquiries.service,
      message: enquiries.message,
      status: enquiries.status,
      createdAt: enquiries.createdAt,
    })
    .from(enquiries)
    .where(and(...where))
    .orderBy(desc(enquiries.createdAt), desc(enquiries.id))
    .limit(200);
}

export async function statusCounts(db: Db, actor: Actor | null, memberId: number) {
  await memberInChapter(db, actor, memberId);
  const rows = await db
    .select({ status: enquiries.status, n: count() })
    .from(enquiries)
    .where(and(eq(enquiries.memberId, memberId), eq(enquiries.kind, 'member')))
    .groupBy(enquiries.status);
  const by = Object.fromEntries(rows.map((r) => [r.status, Number(r.n)]));
  return { new: by.new ?? 0, contacted: by.contacted ?? 0, converted: by.converted ?? 0 };
}

/** Count for the Home card and the tab badge (no permission check: the member's own id from the session). */
export async function newEnquiryCount(db: Db, memberId: number) {
  const [row] = await db
    .select({ n: count() })
    .from(enquiries)
    .where(and(eq(enquiries.memberId, memberId), eq(enquiries.kind, 'member'), eq(enquiries.status, 'new')));
  return Number(row?.n ?? 0);
}

/** One enquiry; another member's → ForbiddenError (the resource check runs on its member). */
export async function getEnquiry(db: Db, actor: Actor | null, id: number) {
  const [e] = await db
    .select()
    .from(enquiries)
    .where(and(eq(enquiries.id, id), eq(enquiries.kind, 'member')));
  if (!e || !e.memberId) throw new EnquiryError('Enquiry not found.');
  await memberInChapter(db, actor, e.memberId);
  return e;
}

export async function setLeadStatus(db: Db, actor: Actor | null, id: number, status: unknown) {
  const s = z.enum(MEMBER_STATUSES).parse(status);
  const e = await getEnquiry(db, actor, id);
  if (e.status === s) return;
  await db.update(enquiries).set({ status: s }).where(eq(enquiries.id, id));
  const me = actor as Actor;
  if (me.memberId !== e.memberId)
    await audit(db, {
      chapterId: me.chapterId,
      actorUserId: me.userId,
      action: 'enquiry.status_changed',
      targetType: 'enquiry',
      targetId: id,
      before: { status: e.status },
      after: { status: s },
    });
}

/* ── Visitor requests from the chapter site (FR-CHAP-006; the LT inbox and emails are 5C) ───────── */

export const visitInput = z.object({
  kind: z.enum(['visit', 'join']).default('visit'),
  name: z.string().trim().min(2, 'Enter your name').max(120),
  phone: z
    .string()
    .trim()
    .transform((v, ctx) => {
      const e = normalizePhone(v);
      if (!e) ctx.addIssue({ code: 'custom', message: 'Enter a valid phone number' });
      return e ?? '';
    }),
  email: z
    .email('Enter a valid email address')
    .trim()
    .toLowerCase()
    .max(255)
    .optional()
    .or(z.literal('').transform(() => undefined)),
  business: z
    .string()
    .trim()
    .max(160)
    .optional()
    .transform((v) => v || null),
  meet: z
    .string()
    .trim()
    .max(160)
    .optional()
    .transform((v) => v || null),
  message: z
    .string()
    .trim()
    .max(1000, 'Keep it under 1000 characters')
    .optional()
    .transform((v) => v || null),
  website: z.string().optional(),
  startedAt: z.number().int().optional(),
});

/** "Visit the chapter" / "Join" form: same spam rules as member enquiries; stored for the LT. */
export async function submitVisit(
  db: Db,
  raw: unknown,
  ctx: { ip: string; chapterId: number; sourceUrl?: string | null; now?: number },
): Promise<SubmitResult> {
  const input = visitInput.parse(raw);
  const now = ctx.now ?? Date.now();
  if (input.website || (input.startedAt && now - input.startedAt < MIN_FILL_MS)) return { status: 'dropped' };
  const hash = ipHash(ctx.ip);
  const limit = await hit(`enquiry:${hash}`, await perHour(db, ctx.chapterId), ENQUIRY_LIMIT.windowSeconds);
  if (!limit.allowed) return { status: 'limited', retryAfterSeconds: limit.retryAfterSeconds };
  const [dup] = await db
    .select({ id: enquiries.id })
    .from(enquiries)
    .where(
      and(
        eq(enquiries.chapterId, ctx.chapterId),
        eq(enquiries.kind, input.kind),
        eq(enquiries.phone, input.phone),
        gte(enquiries.createdAt, new Date(now - DUP_WINDOW_MS)),
      ),
    )
    .limit(1);
  if (dup) return { status: 'duplicate', id: dup.id };
  const [res] = await db.insert(enquiries).values({
    chapterId: ctx.chapterId,
    memberId: null,
    kind: input.kind,
    name: input.name,
    phone: input.phone,
    email: input.email ?? null,
    service: input.business,
    message:
      [input.meet ? `Would like to meet: ${input.meet}` : null, input.message].filter(Boolean).join('\n\n') ||
      null,
    sourceUrl: ctx.sourceUrl?.slice(0, 500) ?? null,
    ipHash: hash,
  });
  // FR-NOTIF-005: saved first, then the LT (or the configured recipients) are emailed.
  await notifyVisitorRequest(db, ctx.chapterId, res.insertId);
  return { status: 'created', id: res.insertId };
}
