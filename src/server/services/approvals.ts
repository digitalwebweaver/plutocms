import { and, asc, eq } from 'drizzle-orm';
import { alias } from 'drizzle-orm/mysql-core';
import { z } from 'zod';
import type { Db } from '@/db';
import { approvals, members, profiles, testimonials, users } from '@/db/schema';
import type { Actor } from '@/server/auth/actor';
import { assertNotSelf, requirePermission } from '@/server/rbac/require';
import { audit } from './audit';
import { approvalDecided } from './events';
import { applyPublish, type Snapshot } from './publishing';
import { applySlug, SlugError } from './slugs';

/**
 * LT approval queue (FR-LT-001/003): new slugs and slug changes, first publishes, testimonials. Nobody
 * approves their own request (ROLE-008). Notifying the member (FR-NOTIF-007) joins in 4B.
 */

export class ApprovalError extends Error {
  name = 'ApprovalError';
}

export type QueueItem = {
  key: string;
  kind: 'slug' | 'first_publish' | 'testimonial';
  id: number;
  memberId: number;
  memberName: string;
  businessName: string;
  requestedBy: string | null;
  createdAt: Date;
  slug?: { from: string | null; to: string };
  testimonial?: { authorName: string; company: string | null; quote: string; rating: number | null };
};

/** Everything waiting, oldest first. */
export async function approvalQueue(db: Db, actor: Actor | null): Promise<QueueItem[]> {
  const me = await requirePermission(db, actor, 'approval.act');
  const requester = alias(users, 'requester');
  const owner = alias(users, 'owner');
  const rows = await db
    .select({
      id: approvals.id,
      type: approvals.type,
      payload: approvals.payload,
      memberId: approvals.memberId,
      createdAt: approvals.createdAt,
      memberName: owner.name,
      businessName: members.businessName,
      requestedBy: requester.name,
    })
    .from(approvals)
    .innerJoin(members, eq(members.id, approvals.memberId))
    .innerJoin(owner, eq(owner.id, members.userId))
    .leftJoin(requester, eq(requester.id, approvals.requestedBy))
    .where(and(eq(approvals.chapterId, me.chapterId), eq(approvals.status, 'pending')))
    .orderBy(asc(approvals.createdAt));
  const tRows = await db
    .select({
      id: testimonials.id,
      memberId: members.id,
      memberName: users.name,
      businessName: members.businessName,
      createdAt: testimonials.updatedAt,
      authorName: testimonials.authorName,
      company: testimonials.company,
      quote: testimonials.quote,
      rating: testimonials.rating,
    })
    .from(testimonials)
    .innerJoin(profiles, eq(profiles.id, testimonials.profileId))
    .innerJoin(members, eq(members.id, profiles.memberId))
    .innerJoin(users, eq(users.id, members.userId))
    .where(and(eq(members.chapterId, me.chapterId), eq(testimonials.status, 'pending')))
    .orderBy(asc(testimonials.updatedAt));

  return [
    ...rows
      .filter((r) => r.type !== 'testimonial')
      .map((r) => ({
        key: `a${r.id}`,
        kind: r.type as 'slug' | 'first_publish',
        id: r.id,
        memberId: r.memberId,
        memberName: r.memberName,
        businessName: r.businessName,
        requestedBy: r.requestedBy,
        createdAt: r.createdAt,
        slug:
          r.type === 'slug'
            ? {
                from: (r.payload as { from?: string | null }).from ?? null,
                to: String((r.payload as { slug?: string }).slug),
              }
            : undefined,
      })),
    ...tRows.map((t) => ({
      key: `t${t.id}`,
      kind: 'testimonial' as const,
      id: t.id,
      memberId: t.memberId,
      memberName: t.memberName,
      businessName: t.businessName,
      requestedBy: t.memberName,
      createdAt: t.createdAt,
      testimonial: { authorName: t.authorName, company: t.company, quote: t.quote, rating: t.rating },
    })),
  ].sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
}

export async function pendingCount(db: Db, actor: Actor | null) {
  return (await approvalQueue(db, actor)).length;
}

const decision = z.object({
  kind: z.enum(['slug', 'first_publish', 'testimonial']),
  id: z.number().int().positive(),
  approve: z.boolean(),
  reason: z
    .string()
    .trim()
    .max(500)
    .optional()
    .transform((v) => v || null),
});

/** Approve or reject one item. Approving a slug or first publish applies it. */
export async function decide(db: Db, actor: Actor | null, raw: unknown) {
  const me = await requirePermission(db, actor, 'approval.act');
  const d = decision.parse(raw);

  if (d.kind === 'testimonial') {
    const [t] = await db
      .select({
        id: testimonials.id,
        status: testimonials.status,
        memberId: members.id,
        chapterId: members.chapterId,
        ownerUserId: members.userId,
      })
      .from(testimonials)
      .innerJoin(profiles, eq(profiles.id, testimonials.profileId))
      .innerJoin(members, eq(members.id, profiles.memberId))
      .where(eq(testimonials.id, d.id));
    if (!t || t.chapterId !== me.chapterId || t.status !== 'pending')
      throw new ApprovalError('This item is no longer waiting.');
    assertNotSelf(me, t.ownerUserId); // a testimonial on your own page isn't yours to approve
    await db
      .update(testimonials)
      .set({ status: d.approve ? 'approved' : 'rejected', approvedBy: d.approve ? me.userId : null })
      .where(eq(testimonials.id, t.id));
    await approvalDecided(db, {
      memberId: t.memberId,
      kind: 'testimonial',
      approved: d.approve,
      reason: d.reason,
    });
    await audit(db, {
      chapterId: me.chapterId,
      actorUserId: me.userId,
      action: d.approve ? 'approval.testimonial_approved' : 'approval.testimonial_rejected',
      targetType: 'member',
      targetId: t.memberId,
      after: { testimonialId: t.id, reason: d.reason },
    });
    return;
  }

  const [a] = await db
    .select({
      id: approvals.id,
      type: approvals.type,
      status: approvals.status,
      chapterId: approvals.chapterId,
      memberId: approvals.memberId,
      payload: approvals.payload,
      requestedBy: approvals.requestedBy,
      ownerUserId: members.userId,
    })
    .from(approvals)
    .innerJoin(members, eq(members.id, approvals.memberId))
    .where(eq(approvals.id, d.id));
  if (!a || a.chapterId !== me.chapterId || a.type !== d.kind || a.status !== 'pending')
    throw new ApprovalError('This item is no longer waiting.');
  assertNotSelf(me, a.requestedBy);
  assertNotSelf(me, a.ownerUserId);

  if (d.approve) {
    // Mark it first: applyPublish closes other waiting first-publish requests, not this one.
    await db
      .update(approvals)
      .set({ status: 'approved', decidedBy: me.userId, decidedAt: new Date(), reason: d.reason })
      .where(eq(approvals.id, a.id));
    try {
      if (a.type === 'slug')
        await applySlug(db, me, a.memberId, String((a.payload as { slug?: string }).slug));
      else await applyPublish(db, me, a.memberId, (a.payload as { snapshot: Snapshot }).snapshot);
    } catch (e) {
      // The slug was taken meanwhile (first approved wins): undo and tell the approver.
      await db
        .update(approvals)
        .set({ status: 'pending', decidedBy: null, decidedAt: null, reason: null })
        .where(eq(approvals.id, a.id));
      if (e instanceof SlugError)
        throw new ApprovalError(`${e.message} Reject this request so the member can pick another.`);
      throw e;
    }
  } else {
    await db
      .update(approvals)
      .set({ status: 'rejected', decidedBy: me.userId, decidedAt: new Date(), reason: d.reason })
      .where(eq(approvals.id, a.id));
  }
  await approvalDecided(db, {
    memberId: a.memberId,
    kind: a.type as 'slug' | 'first_publish',
    approved: d.approve,
    reason: d.reason,
    detail: a.type === 'slug' ? `/${String((a.payload as { slug?: string }).slug)}` : undefined,
  });
  await audit(db, {
    chapterId: me.chapterId,
    actorUserId: me.userId,
    action: `approval.${a.type}_${d.approve ? 'approved' : 'rejected'}`,
    targetType: 'member',
    targetId: a.memberId,
    after: { approvalId: a.id, reason: d.reason },
  });
}
