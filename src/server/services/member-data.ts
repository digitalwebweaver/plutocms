import { and, eq, inArray, like, or } from 'drizzle-orm';
import type { Db } from '@/db';
import {
  accounts,
  approvals,
  enquiries,
  invites,
  ltTerms,
  media,
  members,
  membershipRenewals,
  notificationLog,
  profileSections,
  profiles,
  profileVersions,
  pushSubscriptions,
  services,
  sessions,
  slugHistory,
  socialLinks,
  teamAssignments,
  testimonials,
  twoFactors,
  userNotifications,
  users,
  verifications,
} from '@/db/schema';
import { deletePrefix } from '@/lib/r2';
import type { Actor } from '@/server/auth/actor';
import { ForbiddenError, requirePermission } from '@/server/rbac/require';
import { audit } from './audit';
import { inApp } from './notifications';

/**
 * A member's own data (NFR-COMP-002, FR-MEM-011, India DPDP Act): download everything we hold about them, ask
 * for deletion, and — Super Admin only — anonymise. Anonymising removes personal details, the page, files,
 * enquiries, logins and devices, but keeps the rows other records point to (audit log, chapter history), so
 * the log stays complete and shows "Deleted member".
 */

export class MemberDataError extends Error {}

async function memberRow(db: Db, memberId: number) {
  const [m] = await db
    .select({
      id: members.id,
      userId: members.userId,
      chapterId: members.chapterId,
      businessName: members.businessName,
    })
    .from(members)
    .where(eq(members.id, memberId));
  if (!m) throw new MemberDataError('Member not found.');
  return m;
}

/** The member themselves, or the Super Admin (data requests come to them). */
function mayAccess(actor: Actor | null, m: { id: number; chapterId: number }): actor is Actor {
  return !!actor && actor.chapterId === m.chapterId && (actor.memberId === m.id || actor.isSuperAdmin);
}

/** Everything held about one member, as plain JSON (files as links). Audited. */
export async function exportMemberData(db: Db, actor: Actor | null, memberId: number) {
  const m = await memberRow(db, memberId);
  if (!mayAccess(actor, m)) throw new ForbiddenError('profile.edit.own');
  const [user] = await db
    .select({
      name: users.name,
      email: users.email,
      mobile: users.mobile,
      status: users.status,
      createdAt: users.createdAt,
      consentAt: users.consentAt,
      lastLoginAt: users.lastLoginAt,
      notificationPrefs: users.notificationPrefs,
      announcementEmails: users.announcementEmails,
    })
    .from(users)
    .where(eq(users.id, m.userId));
  const [member] = await db.select().from(members).where(eq(members.id, memberId));
  const pages = await db.select().from(profiles).where(eq(profiles.memberId, memberId));
  const pageIds = pages.map((p) => p.id);
  const byPage = async <T>(q: (ids: number[]) => Promise<T[]>) => (pageIds.length ? q(pageIds) : []);
  const [sections, svc, social, reviews, files, received, terms, teams, renewals] = await Promise.all([
    byPage((ids) => db.select().from(profileSections).where(inArray(profileSections.profileId, ids))),
    byPage((ids) => db.select().from(services).where(inArray(services.profileId, ids))),
    byPage((ids) => db.select().from(socialLinks).where(inArray(socialLinks.profileId, ids))),
    byPage((ids) => db.select().from(testimonials).where(inArray(testimonials.profileId, ids))),
    db
      .select({
        id: media.id,
        kind: media.kind,
        key: media.r2Key,
        alt: media.altText,
        createdAt: media.createdAt,
      })
      .from(media)
      .where(eq(media.ownerMemberId, memberId)),
    db.select().from(enquiries).where(eq(enquiries.memberId, memberId)),
    db.select().from(ltTerms).where(eq(ltTerms.userId, m.userId)),
    db.select().from(teamAssignments).where(eq(teamAssignments.memberId, memberId)),
    db.select().from(membershipRenewals).where(eq(membershipRenewals.memberId, memberId)),
  ]);
  await audit(db, {
    chapterId: m.chapterId,
    actorUserId: actor.userId,
    action: 'member.data_exported',
    targetType: 'member',
    targetId: memberId,
  });
  return {
    exportedAt: new Date().toISOString(),
    about: 'Everything LVB Pluto holds about this member. Files are listed as links (log in to open drafts).',
    account: user,
    member,
    page: { versions: pages, sections, services: svc, socialLinks: social, testimonials: reviews },
    files: files.map((f) => ({ ...f, url: `/media/${f.key}` })),
    enquiriesReceived: received,
    chapterRoles: terms,
    teams,
    membershipRenewals: renewals,
  };
}

/** The member asks for deletion: recorded, and the Super Admin(s) are told in the app. */
export async function requestDeletion(db: Db, actor: Actor | null) {
  if (!actor?.memberId) throw new ForbiddenError('profile.edit.own');
  await audit(db, {
    chapterId: actor.chapterId,
    actorUserId: actor.userId,
    action: 'member.deletion_requested',
    targetType: 'member',
    targetId: actor.memberId,
  });
  const admins = await db
    .select({ id: users.id })
    .from(users)
    .where(
      and(eq(users.chapterId, actor.chapterId), eq(users.isSuperAdmin, true), eq(users.status, 'active')),
    );
  await inApp(
    db,
    admins.map((a) => a.id),
    {
      kind: 'deletion_request',
      title: `${actor.name} asked for their data to be deleted`,
      body: 'Check with them, then delete their data from their member record (Super Admin).',
      link: `/lt/members/${actor.memberId}`,
    },
  );
}

/**
 * Super Admin: anonymise a member. `confirmName` must be the member's current name (typed to confirm).
 * Returns how many stored files were removed. Not reversible (backups age out after 30 days).
 */
export async function anonymiseMember(db: Db, actor: Actor | null, memberId: number, confirmName: string) {
  const me = await requirePermission(db, actor, 'settings.manage');
  const m = await memberRow(db, memberId);
  if (m.chapterId !== me.chapterId) throw new ForbiddenError('settings.manage');
  if (m.userId === me.userId) throw new MemberDataError('You can’t delete your own account here.');
  const [u] = await db
    .select({ name: users.name, email: users.email })
    .from(users)
    .where(eq(users.id, m.userId));
  if (!u) throw new MemberDataError('Member not found.');
  if (confirmName.trim().toLowerCase() !== u.name.trim().toLowerCase())
    throw new MemberDataError('Type the member’s name exactly to confirm.');

  const files = await db
    .select({ id: media.id, key: media.r2Key })
    .from(media)
    .where(eq(media.ownerMemberId, memberId));
  const pages = (
    await db.select({ id: profiles.id }).from(profiles).where(eq(profiles.memberId, memberId))
  ).map((p) => p.id);
  const label = `Deleted member ${memberId}`;

  await db.transaction(async (tx) => {
    // Page content and everything hanging off it.
    if (pages.length) {
      await tx.delete(profileSections).where(inArray(profileSections.profileId, pages));
      await tx.delete(services).where(inArray(services.profileId, pages));
      await tx.delete(socialLinks).where(inArray(socialLinks.profileId, pages));
      await tx.delete(testimonials).where(inArray(testimonials.profileId, pages));
    }
    await tx.delete(profileVersions).where(eq(profileVersions.memberId, memberId));
    await tx.delete(profiles).where(eq(profiles.memberId, memberId));
    await tx.delete(slugHistory).where(eq(slugHistory.memberId, memberId));
    await tx.delete(approvals).where(eq(approvals.memberId, memberId));
    // Other people's messages to this member: no longer needed by anyone.
    await tx.delete(enquiries).where(eq(enquiries.memberId, memberId));
    if (files.length)
      await tx.delete(media).where(
        inArray(
          media.id,
          files.map((f) => f.id),
        ),
      );
    // Logins, devices, codes and notices.
    await tx.delete(sessions).where(eq(sessions.userId, m.userId));
    await tx.delete(accounts).where(eq(accounts.userId, m.userId));
    await tx.delete(twoFactors).where(eq(twoFactors.userId, m.userId));
    await tx.delete(invites).where(eq(invites.userId, m.userId));
    await tx.delete(pushSubscriptions).where(eq(pushSubscriptions.userId, m.userId));
    await tx.delete(userNotifications).where(eq(userNotifications.userId, m.userId));
    await tx
      .delete(verifications)
      .where(or(eq(verifications.identifier, u.email), like(verifications.identifier, `%${m.userId}%`)));
    await tx
      .update(notificationLog)
      .set({ toEmail: null })
      .where(eq(notificationLog.recipientUserId, m.userId));
    // The rows other records point to stay, emptied of personal details.
    await tx
      .update(users)
      .set({
        name: label,
        email: `deleted-${memberId}@deleted.invalid`,
        mobile: null,
        image: null,
        status: 'deactivated',
        emailVerified: false,
        twoFactorEnabled: false,
        notificationEmail: null,
        notificationPrefs: null,
        consentAt: null,
      })
      .where(eq(users.id, m.userId));
    await tx
      .update(members)
      .set({
        businessName: label,
        slug: null,
        city: null,
        publishedAt: null,
        status: 'deactivated',
        completeness: 0,
      })
      .where(eq(members.id, memberId));
  });

  // Files after the database: a failure here leaves orphan files, never a page pointing at missing ones.
  let removed = 0;
  for (const f of files) removed += await deletePrefix(f.key);

  await audit(db, {
    chapterId: me.chapterId,
    actorUserId: me.userId,
    action: 'member.anonymised',
    targetType: 'member',
    targetId: memberId,
    after: { files: files.length, objects: removed },
  });
  return { files: files.length, objects: removed };
}
