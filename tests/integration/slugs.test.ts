/** 3F acceptance: slugs (FR-SLUG-001…008) and the approval queue (FR-LT-001/003, ROLE-008). */
import { randomUUID } from 'node:crypto';
import { and, eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import { createDb } from '../../src/db';
import {
  approvals,
  ltTerms,
  media,
  members,
  profiles,
  slugHistory,
  testimonials,
  users,
} from '../../src/db/schema';
import { seedBase } from '../../src/db/seed';
import { addDays, todayIn } from '../../src/lib/format';
import { getActor, type Actor } from '../../src/server/auth/actor';
import { ForbiddenError } from '../../src/server/rbac/require';
import { setSetting } from '../../src/server/settings';
import { approvalQueue, ApprovalError, decide } from '../../src/server/services/approvals';
import { acceptInvite, createInvite } from '../../src/server/services/invites';
import { insertMember } from '../../src/server/services/members';
import { saveSection, saveService } from '../../src/server/services/page-editor';
import { saveTestimonial } from '../../src/server/services/page-sections';
import { setHeroImage } from '../../src/server/services/profiles';
import { publish } from '../../src/server/services/publishing';
import { checkSlug, requestSlug, resolveSlug, SlugError, slugify } from '../../src/server/services/slugs';

const db = createDb(inject('dbUrl'));
let chapterId = 0;
let admin: Actor;
const tag = () => randomUUID().slice(0, 6);

async function person(lt = false, city = 'Vadodara') {
  const { userId, memberId } = await insertMember(db, {
    chapterId,
    name: `Slug ${tag()}`,
    email: `slug-${randomUUID()}@test.local`,
    businessName: 'Slug Co',
    city,
  });
  const { token } = await createInvite(db, { userId });
  await acceptInvite(db, token, 'mango river cycle tea');
  if (lt) {
    await db.insert(ltTerms).values({
      chapterId,
      userId,
      role: 'vice_president',
      startsOn: addDays(todayIn(), -1),
      endsOn: addDays(todayIn(), 9),
    });
    await db.update(users).set({ twoFactorEnabled: true }).where(eq(users.id, userId));
  }
  return { memberId, userId, actor: (await getActor(db, userId)) as Actor };
}

const pendingOf = async (memberId: number, type: 'slug' | 'first_publish') =>
  db
    .select()
    .from(approvals)
    .where(and(eq(approvals.memberId, memberId), eq(approvals.type, type), eq(approvals.status, 'pending')));

beforeAll(async () => {
  ({ chapterId } = await seedBase(db, {
    chapterDomain: 'slugs.lvbpluto.local',
    superAdminEmail: 'owner-slugs@test.local',
  }));
  const [sa] = await db.select({ id: users.id }).from(users).where(eq(users.email, 'owner-slugs@test.local'));
  await db
    .update(users)
    .set({ twoFactorEnabled: true, status: 'active' })
    .where(eq(users.id, sa?.id ?? ''));
  admin = (await getActor(db, sa?.id ?? '')) as Actor;
});
afterAll(() => db.$client.end());

describe('slug rules (FR-SLUG-002/003)', () => {
  it('suggests from the business name; reserved and invalid refused; taken → suggestions with the city', async () => {
    expect(slugify('Shah Interiors')).toBe('shah-interiors');
    expect(slugify('  Dr. Mehta’s Clinic & Spa!! ')).toBe('dr-mehta-s-clinic-and-spa');
    const a = await person();
    expect(await checkSlug(db, chapterId, a.memberId, 'admin')).toMatchObject({
      ok: false,
      reason: 'reserved',
    });
    expect(await checkSlug(db, chapterId, a.memberId, 'Ab')).toMatchObject({ ok: false, reason: 'invalid' });
    expect(await checkSlug(db, chapterId, a.memberId, '-shah--x-')).toMatchObject({
      ok: false,
      reason: 'invalid',
    });

    const base = `shah-interiors-${tag()}`;
    await db.update(members).set({ slug: base }).where(eq(members.id, a.memberId));
    const b = await person();
    const taken = await checkSlug(db, chapterId, b.memberId, base, 'Vadodara');
    expect(taken).toMatchObject({ ok: false, reason: 'taken' });
    expect(taken.ok === false && taken.suggestions[0]).toBe(`${base}-vadodara`);
  });
});

describe('requests, approval, redirects (FR-SLUG-004…007)', () => {
  it('request → pending; LT approves → resolves; change → old 301s to new; no chains; cooldown for members only', async () => {
    const m = await person();
    const lt = await person(true);
    const s1 = `shah-interiors-${tag()}`;
    expect((await requestSlug(db, m.actor, m.memberId, s1)).status).toBe('pending');
    expect(await resolveSlug(db, chapterId, s1)).toBeNull();

    const [req] = await pendingOf(m.memberId, 'slug');
    await decide(db, lt.actor, { kind: 'slug', id: req?.id, approve: true });
    expect(await resolveSlug(db, chapterId, s1)).toEqual({ memberId: m.memberId, redirectTo: null });

    const s2 = `shah-design-studio-${tag()}`;
    await requestSlug(db, m.actor, m.memberId, s2);
    await decide(db, lt.actor, {
      kind: 'slug',
      id: (await pendingOf(m.memberId, 'slug'))[0]?.id,
      approve: true,
    });
    expect(await resolveSlug(db, chapterId, s1)).toEqual({ memberId: m.memberId, redirectTo: s2 });

    // Second change within 90 days: blocked for the member…
    const s3 = `shah-studio-${tag()}`;
    await expect(requestSlug(db, m.actor, m.memberId, s3)).rejects.toThrow(
      /change your address again in \d+ days/,
    );
    // …the LT can do it, applied at once.
    expect((await requestSlug(db, lt.actor, m.memberId, s3)).status).toBe('applied');
    // Both older slugs point straight at the newest (no A → B → C chain).
    expect(await resolveSlug(db, chapterId, s1)).toEqual({ memberId: m.memberId, redirectTo: s3 });
    expect(await resolveSlug(db, chapterId, s2)).toEqual({ memberId: m.memberId, redirectTo: s3 });

    // Old slugs are never given to someone else.
    const other = await person();
    expect(await checkSlug(db, chapterId, other.memberId, s1)).toMatchObject({ ok: false, reason: 'taken' });
    const hist = await db.select().from(slugHistory).where(eq(slugHistory.memberId, m.memberId));
    expect(hist.map((h) => h.newSlug)).toEqual([s3, s3]);
  });

  it('an LT member can’t approve their own slug request', async () => {
    const lt = await person(true);
    await requestSlug(db, lt.actor, lt.memberId, `my-own-${tag()}`);
    const [req] = await pendingOf(lt.memberId, 'slug');
    await expect(decide(db, lt.actor, { kind: 'slug', id: req?.id, approve: true })).rejects.toThrow(
      ForbiddenError,
    );
    const another = await person(true);
    await decide(db, another.actor, { kind: 'slug', id: req?.id, approve: true });
  });

  it('two members ask for the same slug: first approved wins, the second stays pending with a message', async () => {
    const a = await person();
    const b = await person();
    const lt = await person(true);
    const s = `same-name-${tag()}`;
    await requestSlug(db, a.actor, a.memberId, s);
    await requestSlug(db, b.actor, b.memberId, s);
    await decide(db, lt.actor, {
      kind: 'slug',
      id: (await pendingOf(a.memberId, 'slug'))[0]?.id,
      approve: true,
    });
    await expect(
      decide(db, lt.actor, { kind: 'slug', id: (await pendingOf(b.memberId, 'slug'))[0]?.id, approve: true }),
    ).rejects.toThrow(ApprovalError);
    expect(await pendingOf(b.memberId, 'slug')).toHaveLength(1);
    await expect(requestSlug(db, b.actor, b.memberId, s)).rejects.toThrow(SlugError);
  });
});

describe('approval queue (FR-LT-001/003)', () => {
  it('first publish with approval on → pending; LT approves → page published', async () => {
    await setSetting(db, admin, 'approvals', 'firstPublish', true);
    const m = await person();
    const lt = await person(true);
    const [av] = await db.insert(media).values({
      chapterId,
      ownerMemberId: m.memberId,
      kind: 'avatar',
      r2Key: `m/${randomUUID()}`,
      width: 640,
      altText: 'x',
    });
    await setHeroImage(db, m.actor, m.memberId, 'avatar', av.insertId);
    await saveSection(db, m.actor, m.memberId, 'hero', { designation: 'Founder' });
    await saveSection(db, m.actor, m.memberId, 'quick_actions', {
      phones: [{ number: '9824033333', public: true }],
    });
    await saveSection(db, m.actor, m.memberId, 'about_business', {
      aboutBusiness: '<p>We make lovely things for people in Vadodara, every day of the week.</p>',
    });
    await saveSection(db, m.actor, m.memberId, 'about_member', {
      aboutMember: '<p>Founder with ten years of work.</p>',
    });
    await saveService(db, m.actor, m.memberId, null, { title: 'Things' });
    await saveSection(db, m.actor, m.memberId, 'contact', {
      address: { line1: '1 Road', city: 'Vadodara' },
      hours: [],
    });
    expect((await publish(db, m.actor, m.memberId)).status).toBe('pending');

    const queue = await approvalQueue(db, lt.actor);
    const item = queue.find((q) => q.kind === 'first_publish' && q.memberId === m.memberId);
    expect(item).toBeDefined();
    await decide(db, lt.actor, { kind: 'first_publish', id: item?.id, approve: true });
    const pub = await db
      .select()
      .from(profiles)
      .where(and(eq(profiles.memberId, m.memberId), eq(profiles.state, 'published')));
    expect(pub[0]?.designation).toBe('Founder');
    expect(
      (
        await db
          .select()
          .from(approvals)
          .where(eq(approvals.id, item?.id ?? 0))
      )[0]?.status,
    ).toBe('approved');
  });

  it('testimonials: approve / reject with reason; a testimonial on your own page isn’t yours to approve', async () => {
    const m = await person();
    const lt = await person(true);
    const id = await saveTestimonial(db, m.actor, m.memberId, null, {
      authorName: 'Rita',
      quote: 'Wonderful work, highly recommended.',
    });
    expect((await approvalQueue(db, lt.actor)).some((q) => q.kind === 'testimonial' && q.id === id)).toBe(
      true,
    );
    await decide(db, lt.actor, { kind: 'testimonial', id, approve: true });
    expect((await db.select().from(testimonials).where(eq(testimonials.id, id)))[0]).toMatchObject({
      status: 'approved',
      approvedBy: lt.userId,
    });

    const own = await saveTestimonial(db, lt.actor, lt.memberId, null, {
      authorName: 'Self',
      quote: 'A testimonial on my own page.',
    });
    await expect(decide(db, lt.actor, { kind: 'testimonial', id: own, approve: true })).rejects.toThrow(
      ForbiddenError,
    );
    const other = await person(true);
    await decide(db, other.actor, {
      kind: 'testimonial',
      id: own,
      approve: false,
      reason: 'Needs a real client name',
    });
    expect((await db.select().from(testimonials).where(eq(testimonials.id, own)))[0]?.status).toBe(
      'rejected',
    );
  });

  it('members can’t see or act on the queue', async () => {
    const m = await person();
    await expect(approvalQueue(db, m.actor)).rejects.toThrow(ForbiddenError);
  });
});
