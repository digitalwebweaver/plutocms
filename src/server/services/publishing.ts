import { and, asc, desc, eq, inArray, notInArray, sql } from 'drizzle-orm';
import type { Db } from '@/db';
import {
  approvals,
  categories,
  chapters,
  media,
  members,
  profiles,
  profileSections,
  profileVersions,
  services,
  socialLinks,
  users,
} from '@/db/schema';
import type { Actor } from '@/server/auth/actor';
import { requirePermission } from '@/server/rbac/require';
import { getSetting } from '@/server/settings';
import { memberSeo } from '@/server/seo/member';
import { audit } from './audit';
import { mediaUrls, type MediaKind } from './media';
import { sanitizeRich } from './page-editor';
import { allowedSections, approvedTestimonials, LAYOUT } from './page-sections';
import { memberAssignments, memberBadges } from './teams';
import { ROLE_TITLE, termRange } from './lt-terms';
import { ltTerms } from '@/db/schema';
import { todayIn } from '@/lib/format';

/**
 * Draft → published (FR-APP-005…008, FR-APP-011, FR-SITE-018). Draft and published are separate profile
 * rows, each with its own sections, services and social links. Publishing copies a snapshot of the draft
 * into the published row and keeps the last 10 snapshots as versions; restoring writes a snapshot back to
 * the draft only. Public pages read the published row and nothing else.
 */

export class PublishError extends Error {
  name = 'PublishError';
}

export const KEEP_VERSIONS = 10;

/** Content columns copied between draft, published and versions (everything except identity/timestamps). */
const CONTENT_COLS = [
  'avatarMediaId',
  'logoMediaId',
  'coverMediaId',
  'designation',
  'tagline',
  'aboutBusiness',
  'aboutMember',
  'yearsExperience',
  'qualifications',
  'foundedYear',
  'teamSize',
  'serviceAreas',
  'languages',
  'contact',
  'address',
  'geoLat',
  'geoLng',
  'hours',
  'themeLayout',
  'themeAccent',
  'seoTitle',
  'seoDescription',
  'summary',
  'faq',
  'hideBadges',
  'sectionOrder',
] as const satisfies (keyof typeof profiles.$inferSelect)[];

type ProfileRow = typeof profiles.$inferSelect;
export type Snapshot = {
  profile: Pick<ProfileRow, (typeof CONTENT_COLS)[number]>;
  sections: { type: string; visible: boolean; position: number; content: Record<string, unknown> | null }[];
  services: {
    title: string;
    description: string | null;
    priceText: string | null;
    imageMediaId: number | null;
    position: number;
  }[];
  social: { platform: string; url: string; position: number }[];
  /** Approved testimonials at publish time (history only; the page shows approved ones live). */
  testimonials?: { authorName: string; company: string | null; quote: string; rating: number | null }[];
};

async function profileRow(db: Db, memberId: number, state: 'draft' | 'published') {
  const [p] = await db
    .select()
    .from(profiles)
    .where(and(eq(profiles.memberId, memberId), eq(profiles.state, state)));
  return p ?? null;
}

/** Everything a page is made of, read from one profile row. */
export async function collect(db: Db, profile: ProfileRow): Promise<Snapshot> {
  const [secs, svc, soc] = await Promise.all([
    db
      .select({
        type: profileSections.type,
        visible: profileSections.visible,
        position: profileSections.position,
        content: profileSections.content,
      })
      .from(profileSections)
      .where(eq(profileSections.profileId, profile.id))
      .orderBy(asc(profileSections.position), asc(profileSections.id)),
    db
      .select({
        title: services.title,
        description: services.description,
        priceText: services.priceText,
        imageMediaId: services.imageMediaId,
        position: services.position,
      })
      .from(services)
      .where(eq(services.profileId, profile.id))
      .orderBy(asc(services.position), asc(services.id)),
    db
      .select({ platform: socialLinks.platform, url: socialLinks.url, position: socialLinks.position })
      .from(socialLinks)
      .where(eq(socialLinks.profileId, profile.id))
      .orderBy(asc(socialLinks.position)),
  ]);
  return {
    profile: Object.fromEntries(CONTENT_COLS.map((c) => [c, profile[c]])) as Snapshot['profile'],
    sections: secs,
    services: svc,
    social: soc,
  };
}

/** Write a snapshot into the member's draft or published row (creating the published row on first publish). */
async function apply(db: Db, memberId: number, state: 'draft' | 'published', snap: Snapshot) {
  await db.transaction(async (tx) => {
    let [row] = await tx
      .select({ id: profiles.id })
      .from(profiles)
      .where(and(eq(profiles.memberId, memberId), eq(profiles.state, state)));
    if (!row) {
      const [res] = await tx.insert(profiles).values({ memberId, state, ...snap.profile });
      row = { id: res.insertId };
    } else {
      await tx.update(profiles).set(snap.profile).where(eq(profiles.id, row.id));
    }
    const profileId = row.id;
    // Delete by primary key (a no-match DELETE … WHERE profile_id gap-locks and parallel publishes deadlock).
    const secIds = (
      await tx
        .select({ id: profileSections.id })
        .from(profileSections)
        .where(eq(profileSections.profileId, profileId))
    ).map((r) => r.id);
    const svcIds = (
      await tx.select({ id: services.id }).from(services).where(eq(services.profileId, profileId))
    ).map((r) => r.id);
    const socIds = (
      await tx.select({ id: socialLinks.id }).from(socialLinks).where(eq(socialLinks.profileId, profileId))
    ).map((r) => r.id);
    if (secIds.length) await tx.delete(profileSections).where(inArray(profileSections.id, secIds));
    if (svcIds.length) await tx.delete(services).where(inArray(services.id, svcIds));
    if (socIds.length) await tx.delete(socialLinks).where(inArray(socialLinks.id, socIds));
    if (snap.sections.length)
      await tx.insert(profileSections).values(snap.sections.map((s) => ({ ...s, profileId })));
    if (snap.services.length)
      await tx.insert(services).values(snap.services.map((s) => ({ ...s, profileId })));
    if (snap.social.length)
      await tx.insert(socialLinks).values(snap.social.map((s) => ({ ...s, profileId })));
  });
}

/** Media ids a snapshot shows (hero, services, gallery, certificates, downloads). */
export function mediaIdsOf(snap: Snapshot) {
  const ids = [
    snap.profile.avatarMediaId,
    snap.profile.logoMediaId,
    snap.profile.coverMediaId,
    ...snap.services.map((s) => s.imageMediaId),
  ];
  for (const s of snap.sections) {
    if (!s.visible) continue;
    for (const item of (s.content?.items as { mediaId?: number }[] | undefined) ?? [])
      ids.push(item.mediaId ?? null);
  }
  return [...new Set(ids.filter((x): x is number => typeof x === 'number'))];
}

const plain = (html: string | null | undefined) =>
  (html ?? '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/** FR-APP-006: required sections must be complete. Each problem links to its editor. */
export function validateForPublish(snap: Snapshot) {
  const p = snap.profile;
  const problems: { section: string; message: string }[] = [];
  if (!p.avatarMediaId) problems.push({ section: 'hero', message: 'Add your photo.' });
  if (!p.designation && !p.tagline)
    problems.push({ section: 'hero', message: 'Add your designation or a tagline.' });
  if (!p.contact?.phones?.some((x) => x.public) && !(p.contact?.email && p.contact.emailPublic))
    problems.push({ section: 'quick_actions', message: 'Show at least one phone number or your email.' });
  if (plain(p.aboutBusiness).length < 50)
    problems.push({
      section: 'about_business',
      message: 'Write at least a few sentences about the business.',
    });
  if (plain(p.aboutMember).length < 30)
    problems.push({ section: 'about_member', message: 'Write a short bio.' });
  if (!snap.services.length)
    problems.push({ section: 'services', message: 'Add at least one product or service.' });
  if (!p.address?.line1 || !p.address.city)
    problems.push({ section: 'contact', message: 'Add your address and city.' });
  return problems;
}

/**
 * FR-APP-011: 0–100 with the most valuable missing items as tips. Required sections are 60 points;
 * the rest rewards what makes a page convincing.
 */
export function completeness(snap: Snapshot, approvedCount: number) {
  const p = snap.profile;
  const req = validateForPublish(snap);
  const reqSections = new Set(req.map((r) => r.section));
  const vis = (t: string) => snap.sections.find((s) => s.type === t && s.visible);
  const items = (t: string) => ((vis(t)?.content?.items as unknown[] | undefined) ?? []).length;
  const checks: { points: number; ok: boolean; tip: string; section: string }[] = [
    ...['hero', 'quick_actions', 'about_business', 'about_member', 'services', 'contact'].map((s) => ({
      points: 10,
      ok: !reqSections.has(s),
      tip: `Finish ${LAYOUT.find((l) => l.type === s)?.title.toLowerCase() ?? 'your hero'}`,
      section: s,
    })),
    { points: 5, ok: !!p.coverMediaId, tip: 'Add a cover banner', section: 'hero' },
    { points: 5, ok: !!p.logoMediaId, tip: 'Add your business logo', section: 'hero' },
    { points: 8, ok: items('gallery') >= 3, tip: 'Add 3 gallery photos', section: 'gallery' },
    { points: 5, ok: !!vis('faq') && (p.faq?.length ?? 0) > 0, tip: 'Add an FAQ', section: 'faq' },
    {
      points: 4,
      ok: !!vis('social') && snap.social.length > 0,
      tip: 'Add your social links',
      section: 'social',
    },
    {
      points: 5,
      ok: !!vis('testimonials') && approvedCount > 0,
      tip: 'Add a client testimonial',
      section: 'testimonials',
    },
    {
      points: 4,
      ok:
        !!vis('who_i_want_to_meet') &&
        !!(vis('who_i_want_to_meet')?.content as { idealClient?: string } | null)?.idealClient,
      tip: 'Say who you want to meet',
      section: 'who_i_want_to_meet',
    },
    { points: 4, ok: (p.hours?.length ?? 0) > 0, tip: 'Add your business hours', section: 'contact' },
  ];
  const percent = checks.reduce((n, c) => n + (c.ok ? c.points : 0), 0);
  const tips = checks
    .filter((c) => !c.ok)
    .sort((a, b) => b.points - a.points)
    .map((c) => ({ label: c.tip, section: c.section }));
  return { percent, tips };
}

async function memberOf(db: Db, actor: Actor | null, memberId: number) {
  const me = await requirePermission(db, actor, 'profile.edit.own', { memberId });
  const [m] = await db
    .select({
      id: members.id,
      chapterId: members.chapterId,
      status: members.status,
      publishedAt: members.publishedAt,
    })
    .from(members)
    .where(and(eq(members.id, memberId), eq(members.chapterId, me.chapterId)));
  if (!m) throw new PublishError('Member not found.');
  return { me, member: m };
}

/** Status line for My Page: live / draft only / changes not published / waiting for approval. */
export async function publishState(db: Db, actor: Actor | null, memberId: number) {
  const { me, member } = await memberOf(db, actor, memberId);
  const draft = await profileRow(db, memberId, 'draft');
  const published = await profileRow(db, memberId, 'published');
  if (!draft) throw new PublishError('Page not found.');
  const d = await collect(db, draft);
  const [pending] = await db
    .select({ id: approvals.id })
    .from(approvals)
    .where(
      and(
        eq(approvals.memberId, memberId),
        eq(approvals.type, 'first_publish'),
        eq(approvals.status, 'pending'),
      ),
    );
  const changed = published ? JSON.stringify(d) !== JSON.stringify(await collect(db, published)) : true;
  const approved = (await approvedTestimonials(db, draft.id)).length;
  const score = completeness(d, approved);
  await db.update(members).set({ completeness: score.percent }).where(eq(members.id, memberId));
  return {
    live: !!published && !!member.publishedAt,
    changed,
    pendingApproval: !!pending,
    problems: validateForPublish(d),
    completeness: score,
    editingOther: me.memberId !== memberId,
  };
}

/**
 * Publish (FR-APP-006/007). Required sections must be valid. The first publish waits for LT approval when
 * `approvals.firstPublish` is on (3F approves it with `applyPublish`); later publishes go live at once.
 */
export async function publish(db: Db, actor: Actor | null, memberId: number) {
  const { me, member } = await memberOf(db, actor, memberId);
  const draft = await profileRow(db, memberId, 'draft');
  if (!draft) throw new PublishError('Page not found.');
  const snap = await collect(db, draft);
  const problems = validateForPublish(snap);
  if (problems.length) return { status: 'invalid' as const, problems };

  const needsApproval =
    !member.publishedAt && ((await getSetting(db, me.chapterId, 'approvals', 'firstPublish')) as boolean);
  if (needsApproval) {
    // One pending request at a time: a newer publish replaces the older one. Update by primary key: an
    // UPDATE … WHERE member_id that matches nothing gap-locks the index, and parallel inserts deadlock.
    const older = await db
      .select({ id: approvals.id })
      .from(approvals)
      .where(
        and(
          eq(approvals.memberId, memberId),
          eq(approvals.type, 'first_publish'),
          eq(approvals.status, 'pending'),
        ),
      );
    if (older.length)
      await db
        .update(approvals)
        .set({ status: 'rejected', reason: 'Replaced by a newer request', decidedAt: new Date() })
        .where(
          inArray(
            approvals.id,
            older.map((o) => o.id),
          ),
        );
    await db.insert(approvals).values({
      chapterId: me.chapterId,
      memberId,
      type: 'first_publish',
      payload: { snapshot: snap },
      requestedBy: me.userId,
    });
    await audit(db, {
      chapterId: me.chapterId,
      actorUserId: me.userId,
      action: 'profile.publish_requested',
      targetType: 'member',
      targetId: memberId,
    });
    return { status: 'pending' as const };
  }
  await applyPublish(db, me, memberId, snap);
  return { status: 'published' as const };
}

/** Make a snapshot live: published row, version history (last 10), media visibility. Used by 3F approval too. */
export async function applyPublish(db: Db, by: Actor, memberId: number, snap: Snapshot) {
  const [draft] = await db
    .select({ id: profiles.id })
    .from(profiles)
    .where(and(eq(profiles.memberId, memberId), eq(profiles.state, 'draft')));
  const withTestimonials: Snapshot = {
    ...snap,
    testimonials: draft ? await approvedTestimonials(db, draft.id) : [],
  };
  await apply(db, memberId, 'published', snap);
  await db.insert(profileVersions).values({ memberId, snapshot: withTestimonials, publishedBy: by.userId });
  // Keep the newest KEEP_VERSIONS (MySQL/MariaDB can't LIMIT inside IN-subqueries, so pick ids first).
  const keep = (
    await db
      .select({ id: profileVersions.id })
      .from(profileVersions)
      .where(eq(profileVersions.memberId, memberId))
      .orderBy(desc(profileVersions.publishedAt), desc(profileVersions.id))
      .limit(KEEP_VERSIONS)
  ).map((v) => v.id);
  await db
    .delete(profileVersions)
    .where(and(eq(profileVersions.memberId, memberId), notInArray(profileVersions.id, keep)));

  // What the live page shows is public; the rest of the member's uploads stay private.
  const shown = mediaIdsOf(snap);
  await db.update(media).set({ visibility: 'draft' }).where(eq(media.ownerMemberId, memberId));
  if (shown.length)
    await db
      .update(media)
      .set({ visibility: 'public' })
      .where(and(eq(media.ownerMemberId, memberId), inArray(media.id, shown)));

  await db
    .update(members)
    .set({ publishedAt: sql`COALESCE(${members.publishedAt}, NOW(3))` })
    .where(eq(members.id, memberId));
  // The page is live now: a first-publish request still waiting is moot. (3F marks the approval it is
  // acting on as approved before calling this, so it isn't caught here.) By primary key, see publish().
  const waiting = (
    await db
      .select({ id: approvals.id })
      .from(approvals)
      .where(
        and(
          eq(approvals.memberId, memberId),
          eq(approvals.type, 'first_publish'),
          eq(approvals.status, 'pending'),
        ),
      )
  ).map((a) => a.id);
  if (waiting.length)
    await db
      .update(approvals)
      .set({ status: 'rejected', reason: 'Published directly', decidedAt: new Date() })
      .where(inArray(approvals.id, waiting));
  await audit(db, {
    chapterId: by.chapterId,
    actorUserId: by.userId,
    action: 'profile.published',
    targetType: 'member',
    targetId: memberId,
  });
}

export async function listVersions(db: Db, actor: Actor | null, memberId: number) {
  await memberOf(db, actor, memberId);
  return db
    .select({ id: profileVersions.id, publishedAt: profileVersions.publishedAt, by: users.name })
    .from(profileVersions)
    .leftJoin(users, eq(users.id, profileVersions.publishedBy))
    .where(eq(profileVersions.memberId, memberId))
    .orderBy(desc(profileVersions.publishedAt), desc(profileVersions.id));
}

/** FR-APP-008: a version becomes the draft again; the live page changes only at the next publish. */
export async function restoreVersion(db: Db, actor: Actor | null, memberId: number, versionId: number) {
  const { me } = await memberOf(db, actor, memberId);
  const [v] = await db
    .select({ snapshot: profileVersions.snapshot })
    .from(profileVersions)
    .where(and(eq(profileVersions.id, versionId), eq(profileVersions.memberId, memberId)));
  if (!v) throw new PublishError('Version not found.');
  const stored = v.snapshot as Snapshot;
  // Testimonials aren't restored: they're moderated on their own (FR-SITE-009).
  await apply(db, memberId, 'draft', {
    profile: stored.profile,
    sections: stored.sections,
    services: stored.services,
    social: stored.social,
  });
  await audit(db, {
    chapterId: me.chapterId,
    actorUserId: me.userId,
    action: 'profile.version_restored',
    targetType: 'member',
    targetId: memberId,
    after: { versionId },
  });
}

/* ── Page data for rendering (preview now, public page in 3G) ─────────────────────── */

type Img = { url: string; srcSet: string; alt: string; og?: string };

/**
 * Everything the member page component needs, from the draft or the published row. Private fields
 * (membership dates, hidden phones/email, bank details) are never read here (FR-MSHIP-004, FR-SITE-016).
 */
export async function pageData(db: Db, memberId: number, state: 'draft' | 'published') {
  const row = await profileRow(db, memberId, state);
  if (!row) return null;
  const snap = await collect(db, row);
  const [m] = await db
    .select({
      id: members.id,
      userId: members.userId,
      chapterId: members.chapterId,
      name: users.name,
      businessName: members.businessName,
      category: categories.name,
      categorySlug: categories.slug,
      city: members.city,
      slug: members.slug,
      registeredYear: sql<number | null>`YEAR(${members.registeredOn})`,
    })
    .from(members)
    .innerJoin(users, eq(users.id, members.userId))
    .leftJoin(categories, eq(categories.id, members.categoryId))
    .where(eq(members.id, memberId));
  if (!m) return null;
  const [chapter] = await db.select().from(chapters).where(eq(chapters.id, m.chapterId));
  const [
    showBadges,
    showMemberSince,
    allowHide,
    allowed,
    showService,
    accents,
    titlePattern,
    descriptionPattern,
  ] = await Promise.all([
    getSetting(db, m.chapterId, 'member_page', 'showBadges') as Promise<boolean>,
    getSetting(db, m.chapterId, 'member_page', 'showMemberSince') as Promise<boolean>,
    getSetting(db, m.chapterId, 'member_page', 'allowMembersHideBadges') as Promise<boolean>,
    allowedSections(db, m.chapterId),
    getSetting(db, m.chapterId, 'member_page', 'showServiceHistory') as Promise<boolean>,
    getSetting(db, m.chapterId, 'branding', 'accents') as Promise<readonly string[]>,
    getSetting(db, m.chapterId, 'seo', 'titlePattern'),
    getSetting(db, m.chapterId, 'seo', 'descriptionPattern'),
  ]);
  const today = todayIn();
  // FR-TEAM-005: LT roles and team roles, current and past, newest first.
  const service = showService
    ? [
        ...(
          await db
            .select({ role: ltTerms.role, startsOn: ltTerms.startsOn, endsOn: ltTerms.endsOn })
            .from(ltTerms)
            .where(eq(ltTerms.userId, m.userId))
        ).map((t) => ({
          title: ROLE_TITLE[t.role],
          term: termRange(t.startsOn, t.endsOn),
          startsOn: t.startsOn,
          current: t.startsOn <= today && t.endsOn >= today,
          upcoming: t.startsOn > today,
        })),
        ...(await memberAssignments(db, m.id, today)).map((a) => ({
          title: a.displayTitle,
          term: termRange(a.startsOn, a.endsOn),
          startsOn: a.startsOn,
          current: a.status === 'current',
          upcoming: a.status === 'upcoming',
        })),
      ]
        .filter((x) => !x.upcoming)
        .sort((a, b) => b.startsOn.localeCompare(a.startsOn))
    : [];

  const ids = mediaIdsOf(snap);
  const files = ids.length
    ? await db
        .select({
          id: media.id,
          r2Key: media.r2Key,
          kind: media.kind,
          width: media.width,
          alt: media.altText,
        })
        .from(media)
        .where(inArray(media.id, ids))
    : [];
  const img = (id: number | null | undefined): Img | null => {
    const f = files.find((x) => x.id === id);
    return f
      ? { alt: f.alt ?? '', ...mediaUrls({ r2Key: f.r2Key, kind: f.kind as MediaKind, width: f.width }) }
      : null;
  };
  const p = snap.profile;
  const allowedTypes = new Set(allowed.map((a) => a.type));
  // A page without layout rows (published before 3D, or imported) shows the required sections in page order.
  const order = snap.sections.length
    ? snap.sections.filter((s) => s.visible && allowedTypes.has(s.type)).map((s) => s.type)
    : allowed.filter((s) => s.required).map((s) => s.type);
  const content = (t: string) => snap.sections.find((s) => s.type === t)?.content ?? {};
  const badges =
    showBadges && !(allowHide && p.hideBadges) ? await memberBadges(db, { id: m.id, userId: m.userId }) : [];
  const draftRow = state === 'draft' ? row : await profileRow(db, memberId, 'draft');

  const data = {
    memberId: m.id,
    slug: m.slug,
    name: m.name,
    businessName: m.businessName,
    category: m.category,
    categorySlug: m.categorySlug,
    city: m.city,
    memberSince: showMemberSince ? m.registeredYear : null,
    designation: p.designation,
    tagline: p.tagline,
    avatar: img(p.avatarMediaId),
    logo: img(p.logoMediaId),
    cover: img(p.coverMediaId),
    badges,
    phones: (p.contact?.phones ?? [])
      .filter((x) => x.public)
      .map((x) => ({ number: x.number, label: x.label, whatsapp: !!x.whatsapp })),
    email: p.contact?.emailPublic ? (p.contact.email ?? null) : null,
    bookingUrl: p.contact?.bookingUrl ?? null,
    aboutBusiness: p.aboutBusiness ? sanitizeRich(p.aboutBusiness) : null,
    foundedYear: p.foundedYear,
    teamSize: p.teamSize,
    serviceAreas: p.serviceAreas ?? [],
    languages: p.languages ?? [],
    aboutMember: p.aboutMember ? sanitizeRich(p.aboutMember) : null,
    yearsExperience: p.yearsExperience,
    qualifications: p.qualifications,
    services: snap.services.map((s) => ({
      title: s.title,
      description: s.description,
      priceText: s.priceText,
      image: img(s.imageMediaId),
    })),
    gallery: (
      (content('gallery').items as { mediaId?: number; video?: string; caption?: string }[] | undefined) ?? []
    ).map((g) => ({
      image: g.mediaId ? img(g.mediaId) : null,
      video: g.video ?? null,
      caption: g.caption ?? null,
    })),
    meet: content('who_i_want_to_meet') as {
      idealClient?: string;
      idealPartner?: string;
      asks?: string[];
      keywords?: string[];
    },
    testimonials: draftRow ? await approvedTestimonials(db, draftRow.id) : [],
    certificates: (
      (content('certificates').items as
        | { kind: string; title: string; issuer?: string; year?: number; number?: string; mediaId?: number }[]
        | undefined) ?? []
    ).map((c) => ({ ...c, image: img(c.mediaId) })),
    downloads: ((content('downloads').items as { title: string; mediaId: number }[] | undefined) ?? []).map(
      (d) => ({
        title: d.title,
        url: files.find((f) => f.id === d.mediaId)
          ? `/media/${files.find((f) => f.id === d.mediaId)?.r2Key}`
          : null,
      }),
    ),
    faq: p.faq ?? [],
    social: snap.social.map((s) => ({ platform: s.platform, url: s.url })),
    address: p.address ?? null,
    hours: p.hours ?? [],
    payments: content('payments') as { upiId?: string; payeeName?: string; bankOnRequest?: boolean },
    order,
    service,
    accent:
      p.themeAccent && accents.map((a) => a.toLowerCase()).includes(p.themeAccent.toLowerCase())
        ? p.themeAccent
        : null,
    chapter: {
      name: chapter?.name ?? 'LVB Pluto',
      meetingDay: chapter?.meetingDay ?? null,
      meetingTime: chapter?.meetingTime ?? null,
      venue: chapter?.venue ?? null,
    },
    updatedAt: row.updatedAt,
  };
  // FR-SEO-002/009: search title and description, factual summary (member's own wording wins).
  const seo = memberSeo(
    data,
    { seoTitle: p.seoTitle, seoDescription: p.seoDescription, summary: p.summary },
    { title: titlePattern, description: descriptionPattern },
  );
  return { ...data, seo };
}
export type PageData = NonNullable<Awaited<ReturnType<typeof pageData>>>;
