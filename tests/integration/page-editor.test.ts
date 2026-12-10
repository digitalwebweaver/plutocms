/** 3C acceptance: section editors save the draft; LT edits audited; no cross-member edits. */
import { randomUUID } from 'node:crypto';
import { and, eq } from 'drizzle-orm';
import sharp from 'sharp';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import { createDb } from '../../src/db';
import { auditLogs, ltTerms, profiles, services, users } from '../../src/db/schema';
import { seedBase } from '../../src/db/seed';
import { getEnv } from '../../src/lib/env';
import { addDays, todayIn } from '../../src/lib/format';
import { ensureBucket } from '../../src/lib/r2';
import { getActor, type Actor } from '../../src/server/auth/actor';
import { ForbiddenError } from '../../src/server/rbac/require';
import { acceptInvite, createInvite } from '../../src/server/services/invites';
import { MediaError, uploadImage } from '../../src/server/services/media';
import { insertMember } from '../../src/server/services/members';
import {
  deleteService,
  loadEditor,
  moveService,
  saveSection,
  saveService,
} from '../../src/server/services/page-editor';

const db = createDb(inject('dbUrl'));
let chapterId = 0;

async function person(lt = false) {
  const { userId, memberId } = await insertMember(db, {
    chapterId,
    name: `Editor ${randomUUID().slice(0, 4)}`,
    email: `ed-${randomUUID()}@test.local`,
    businessName: 'Ed Co',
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

const draftOf = async (memberId: number) =>
  (
    await db
      .select()
      .from(profiles)
      .where(and(eq(profiles.memberId, memberId), eq(profiles.state, 'draft')))
  )[0];

beforeAll(async () => {
  ({ chapterId } = await seedBase(db, {
    chapterDomain: 'editor.lvbpluto.local',
    superAdminEmail: 'owner-editor@test.local',
  }));
  await ensureBucket(getEnv().R2_BUCKET_MEDIA);
});
afterAll(() => db.$client.end());

describe('saveSection', () => {
  it('writes the draft only (published row untouched) and loadEditor reflects it', async () => {
    const m = await person();
    await saveSection(db, m.actor, m.memberId, 'hero', {
      designation: 'Founder',
      tagline: 'Homes that breathe',
    });
    expect(await draftOf(m.memberId)).toMatchObject({
      designation: 'Founder',
      tagline: 'Homes that breathe',
    });
    const published = await db
      .select()
      .from(profiles)
      .where(and(eq(profiles.memberId, m.memberId), eq(profiles.state, 'published')));
    expect(published).toHaveLength(0);
    expect((await loadEditor(db, m.actor, m.memberId)).draft.designation).toBe('Founder');
  });

  it('<script> in About is stripped before it is stored', async () => {
    const m = await person();
    await saveSection(db, m.actor, m.memberId, 'about_business', {
      aboutBusiness: '<p>Our story<script>document.cookie</script> <b>since 1998</b></p>',
    });
    const stored = (await draftOf(m.memberId))?.aboutBusiness ?? '';
    expect(stored).not.toMatch(/script|cookie/);
    expect(stored).toBe('<p>Our story <strong>since 1998</strong></p>');
  });

  it('quick actions store phones (+91), email and booking link in contact', async () => {
    const m = await person();
    await saveSection(db, m.actor, m.memberId, 'quick_actions', {
      phones: [{ number: '98250 11223', label: 'Office', public: true, whatsapp: true }],
      email: 'hello@edco.in',
      emailPublic: true,
      bookingUrl: 'https://cal.com/edco',
    });
    expect((await draftOf(m.memberId))?.contact).toEqual({
      phones: [{ number: '+919825011223', label: 'Office', public: true, whatsapp: true }],
      email: 'hello@edco.in',
      emailPublic: true,
      bookingUrl: 'https://cal.com/edco',
    });
  });

  it('member A saving member B’s page → 403', async () => {
    const a = await person();
    const b = await person();
    await expect(saveSection(db, a.actor, b.memberId, 'hero', { tagline: 'Hijacked' })).rejects.toThrow(
      ForbiddenError,
    );
    await expect(saveService(db, a.actor, b.memberId, null, { title: 'Spam' })).rejects.toThrow(
      ForbiddenError,
    );
    expect((await draftOf(b.memberId))?.tagline).toBeNull();
  });

  it('LT edit is allowed and audited with before/after; the member’s own saves are not', async () => {
    const m = await person();
    const lt = await person(true);
    await saveSection(db, m.actor, m.memberId, 'hero', { tagline: 'Mine' });
    await saveSection(db, lt.actor, m.memberId, 'hero', { tagline: 'Fixed by the LT' });
    const rows = await db
      .select()
      .from(auditLogs)
      .where(and(eq(auditLogs.action, 'profile.section_edited'), eq(auditLogs.targetId, String(m.memberId))));
    expect(rows).toHaveLength(1);
    expect(rows[0]?.actorUserId).toBe(lt.userId);
    expect(rows[0]?.before).toMatchObject({ section: 'hero', tagline: 'Mine' });
    expect(rows[0]?.after).toMatchObject({ section: 'hero', tagline: 'Fixed by the LT' });
  });

  it('unknown section type → error', async () => {
    const m = await person();
    await expect(saveSection(db, m.actor, m.memberId, 'members' as 'hero', {})).rejects.toThrow(
      'Unknown section.',
    );
  });
});

describe('services (FR-SITE-007, FR-APP-010)', () => {
  it('add, edit, reorder, delete; image must be the member’s own service photo', async () => {
    const m = await person();
    const other = await person();
    const a = await saveService(db, m.actor, m.memberId, null, {
      title: 'Interior design',
      priceText: '₹2,500 onwards',
    });
    const b = await saveService(db, m.actor, m.memberId, null, { title: 'Site visits' });
    await saveService(db, m.actor, m.memberId, b, { title: 'Site visits', description: 'Within Vadodara' });

    const list = async () => (await loadEditor(db, m.actor, m.memberId)).services.map((s) => s.title);
    expect(await list()).toEqual(['Interior design', 'Site visits']);
    await moveService(db, m.actor, m.memberId, b, 'up');
    expect(await list()).toEqual(['Site visits', 'Interior design']);
    await deleteService(db, m.actor, m.memberId, a);
    expect(await list()).toEqual(['Site visits']);
    expect((await loadEditor(db, m.actor, m.memberId)).done.services).toBe(true);

    const jpeg = await sharp({ create: { width: 800, height: 600, channels: 3, background: '#888' } })
      .jpeg()
      .toBuffer();
    const theirs = await uploadImage(db, other.actor, jpeg, { kind: 'service', alt: 'x' });
    await expect(
      saveService(db, m.actor, m.memberId, b, { title: 'Site visits', imageMediaId: theirs.id }),
    ).rejects.toThrow(MediaError);
    const mine = await uploadImage(db, m.actor, jpeg, { kind: 'service', alt: 'Site visit' });
    await saveService(db, m.actor, m.memberId, b, { title: 'Site visits', imageMediaId: mine.id });
    const [row] = await db.select().from(services).where(eq(services.id, b));
    expect(row?.imageMediaId).toBe(mine.id);
  });
});
