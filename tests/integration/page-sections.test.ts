/** 3D acceptance: optional sections, layout order/visibility, gallery limit, testimonials pending. */
import { randomUUID } from 'node:crypto';
import { and, eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import { createDb } from '../../src/db';
import { auditLogs, ltTerms, media, profiles, socialLinks, testimonials, users } from '../../src/db/schema';
import { seedBase } from '../../src/db/seed';
import { addDays, todayIn } from '../../src/lib/format';
import { getActor, type Actor } from '../../src/server/auth/actor';
import { setSetting } from '../../src/server/settings';
import { acceptInvite, createInvite } from '../../src/server/services/invites';
import { MediaError } from '../../src/server/services/media';
import { insertMember } from '../../src/server/services/members';
import {
  approvedTestimonials,
  pageLayout,
  reorderSections,
  saveFaq,
  saveOptional,
  saveSocial,
  saveTestimonial,
  setSectionVisible,
} from '../../src/server/services/page-sections';

const db = createDb(inject('dbUrl'));
let chapterId = 0;
let admin: Actor;

async function person(lt = false) {
  const { userId, memberId } = await insertMember(db, {
    chapterId,
    name: `Opt ${randomUUID().slice(0, 4)}`,
    email: `opt-${randomUUID()}@test.local`,
    businessName: 'Opt Co',
  });
  const { token } = await createInvite(db, { userId });
  await acceptInvite(db, token, 'mango river cycle tea');
  if (lt) {
    await db.insert(ltTerms).values({
      chapterId,
      userId,
      role: 'secretary',
      startsOn: addDays(todayIn(), -1),
      endsOn: addDays(todayIn(), 9),
    });
    await db.update(users).set({ twoFactorEnabled: true }).where(eq(users.id, userId));
  }
  return { memberId, userId, actor: (await getActor(db, userId)) as Actor };
}

/** Media rows without files: enough for reference checks. */
async function fakeMedia(memberId: number, kind: 'gallery' | 'certificate' | 'pdf', n: number) {
  const ids: number[] = [];
  for (let i = 0; i < n; i++) {
    const [r] = await db.insert(media).values({
      chapterId,
      ownerMemberId: memberId,
      kind,
      r2Key: `m/${randomUUID()}`,
      width: 640,
      altText: 'x',
    });
    ids.push(r.insertId);
  }
  return ids;
}

const draftId = async (memberId: number) =>
  (
    await db
      .select({ id: profiles.id })
      .from(profiles)
      .where(and(eq(profiles.memberId, memberId), eq(profiles.state, 'draft')))
  )[0]?.id ?? 0;

beforeAll(async () => {
  ({ chapterId } = await seedBase(db, {
    chapterDomain: 'sections.lvbpluto.local',
    superAdminEmail: 'owner-sections@test.local',
  }));
  const [sa] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, 'owner-sections@test.local'));
  await db
    .update(users)
    .set({ twoFactorEnabled: true, status: 'active' })
    .where(eq(users.id, sa?.id ?? ''));
  admin = (await getActor(db, sa?.id ?? '')) as Actor;
});
afterAll(() => db.$client.end());

describe('gallery (FR-SITE-008)', () => {
  it('30 photos save; a 31st is blocked with a message; other members’ photos are refused', async () => {
    const m = await person();
    const ids = await fakeMedia(m.memberId, 'gallery', 31);
    await saveOptional(db, m.actor, m.memberId, 'gallery', {
      items: ids.slice(0, 30).map((mediaId) => ({ mediaId })),
    });
    await expect(
      saveOptional(db, m.actor, m.memberId, 'gallery', { items: ids.map((mediaId) => ({ mediaId })) }),
    ).rejects.toThrow('The gallery holds up to 30 items.');

    const other = await person();
    const [theirs] = await fakeMedia(other.memberId, 'gallery', 1);
    await expect(
      saveOptional(db, m.actor, m.memberId, 'gallery', { items: [{ mediaId: theirs }] }),
    ).rejects.toThrow(MediaError);
    const [cert] = await fakeMedia(m.memberId, 'certificate', 1);
    await expect(
      saveOptional(db, m.actor, m.memberId, 'gallery', { items: [{ mediaId: cert }] }),
    ).rejects.toThrow(MediaError);
  });

  it('videos: YouTube and Instagram links only', async () => {
    const m = await person();
    await saveOptional(db, m.actor, m.memberId, 'gallery', {
      items: [{ video: 'https://youtu.be/dQw4w9WgXcQ' }, { video: 'https://www.instagram.com/reel/Cx1abc/' }],
    });
    await expect(
      saveOptional(db, m.actor, m.memberId, 'gallery', { items: [{ video: 'https://evil.example/video' }] }),
    ).rejects.toThrow('YouTube or Instagram');
  });

  it('the limit follows the setting', async () => {
    const m = await person();
    const ids = await fakeMedia(m.memberId, 'gallery', 6);
    await setSetting(db, admin, 'member_page', 'galleryLimit', 5);
    try {
      await expect(
        saveOptional(db, m.actor, m.memberId, 'gallery', { items: ids.map((mediaId) => ({ mediaId })) }),
      ).rejects.toThrow('up to 5 items');
    } finally {
      await setSetting(db, admin, 'member_page', 'galleryLimit', 30);
    }
  });
});

describe('testimonials (FR-SITE-009)', () => {
  it('new and edited testimonials are pending and not public until approved', async () => {
    const m = await person();
    const id = await saveTestimonial(db, m.actor, m.memberId, null, {
      authorName: 'Rakesh Mehta',
      company: 'Mehta Foods',
      quote: 'They redesigned our office beautifully.',
      rating: 5,
    });
    const pid = await draftId(m.memberId);
    expect((await db.select().from(testimonials).where(eq(testimonials.id, id)))[0]?.status).toBe('pending');
    expect(await approvedTestimonials(db, pid)).toEqual([]);

    await db.update(testimonials).set({ status: 'approved' }).where(eq(testimonials.id, id));
    expect(await approvedTestimonials(db, pid)).toHaveLength(1);
    await saveTestimonial(db, m.actor, m.memberId, id, {
      authorName: 'Rakesh Mehta',
      quote: 'Edited: they redesigned our office beautifully.',
    });
    expect((await db.select().from(testimonials).where(eq(testimonials.id, id)))[0]?.status).toBe('pending');
    expect(await approvedTestimonials(db, pid)).toEqual([]);
  });
});

describe('layout (FR-SITE-001/002, FR-APP-010)', () => {
  it('default order; reorder persists; Hero can’t be placed; required sections can’t be hidden', async () => {
    const m = await person();
    const layout = await pageLayout(db, m.actor, m.memberId);
    expect(layout.map((s) => s.type)).toEqual([
      'quick_actions',
      'about_business',
      'about_member',
      'services',
      'gallery',
      'who_i_want_to_meet',
      'testimonials',
      'certificates',
      'downloads',
      'faq',
      'social',
      'contact',
      'payments',
    ]);
    expect(layout.filter((s) => s.visible).map((s) => s.type)).toEqual([
      'quick_actions',
      'about_business',
      'about_member',
      'services',
      'contact',
    ]);

    const order = layout.map((s) => s.type).reverse();
    await reorderSections(db, m.actor, m.memberId, order);
    expect((await pageLayout(db, m.actor, m.memberId)).map((s) => s.type)).toEqual(order);
    await expect(reorderSections(db, m.actor, m.memberId, ['hero', ...order.slice(1)])).rejects.toThrow(
      'changed',
    );
    await expect(reorderSections(db, m.actor, m.memberId, order.slice(1))).rejects.toThrow('changed');

    await setSectionVisible(db, m.actor, m.memberId, 'gallery', true);
    expect((await pageLayout(db, m.actor, m.memberId)).find((s) => s.type === 'gallery')?.visible).toBe(true);
    await expect(setSectionVisible(db, m.actor, m.memberId, 'services', false)).rejects.toThrow(
      'Required sections',
    );
  });

  it('sections the chapter switched off disappear and can’t be saved', async () => {
    const m = await person();
    await setSetting(db, admin, 'member_page', 'paymentsEnabled', false);
    try {
      expect((await pageLayout(db, m.actor, m.memberId)).some((s) => s.type === 'payments')).toBe(false);
      await expect(
        saveOptional(db, m.actor, m.memberId, 'payments', { upiId: 'me@okhdfcbank' }),
      ).rejects.toThrow('switched off');
    } finally {
      await setSetting(db, admin, 'member_page', 'paymentsEnabled', true);
    }
  });
});

describe('other optional sections', () => {
  it('payments UPI format; social links must match the platform; FAQ; downloads must be own PDFs', async () => {
    const m = await person();
    await saveOptional(db, m.actor, m.memberId, 'payments', {
      upiId: 'shah.interiors@okhdfcbank',
      bankOnRequest: true,
    });
    await expect(saveOptional(db, m.actor, m.memberId, 'payments', { upiId: 'not a upi' })).rejects.toThrow(
      'UPI ID',
    );

    await saveSocial(db, m.actor, m.memberId, [
      { platform: 'linkedin', url: 'https://www.linkedin.com/in/riya' },
      { platform: 'website', url: 'https://shahinteriors.in' },
    ]);
    expect(
      await db
        .select({ p: socialLinks.platform })
        .from(socialLinks)
        .where(eq(socialLinks.profileId, await draftId(m.memberId))),
    ).toHaveLength(2);
    await expect(
      saveSocial(db, m.actor, m.memberId, [{ platform: 'instagram', url: 'https://evil.example/x' }]),
    ).rejects.toThrow('Instagram');

    await saveFaq(db, m.actor, m.memberId, [
      { q: 'Do you work outside Vadodara?', a: 'Yes, across Gujarat.' },
    ]);
    expect(
      (
        await db
          .select({ faq: profiles.faq })
          .from(profiles)
          .where(eq(profiles.id, await draftId(m.memberId)))
      )[0]?.faq,
    ).toHaveLength(1);

    const [img] = await fakeMedia(m.memberId, 'gallery', 1);
    await expect(
      saveOptional(db, m.actor, m.memberId, 'downloads', { items: [{ title: 'Brochure', mediaId: img }] }),
    ).rejects.toThrow(MediaError);
    const [pdf] = await fakeMedia(m.memberId, 'pdf', 1);
    await saveOptional(db, m.actor, m.memberId, 'downloads', {
      items: [{ title: 'Brochure', mediaId: pdf }],
    });
  });

  it('LT edits of optional sections are audited', async () => {
    const m = await person();
    const lt = await person(true);
    await saveOptional(db, lt.actor, m.memberId, 'who_i_want_to_meet', { idealClient: 'Hotels' });
    const rows = await db
      .select()
      .from(auditLogs)
      .where(and(eq(auditLogs.action, 'profile.section_edited'), eq(auditLogs.targetId, String(m.memberId))));
    expect(rows[0]?.after).toMatchObject({ section: 'who_i_want_to_meet', value: { idealClient: 'Hotels' } });
  });
});
