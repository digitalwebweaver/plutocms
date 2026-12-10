/** 3B acceptance: uploads stored, access rules, alt text rule, hero slots (FR-APP-009, NFR-SEC-006). */
import { randomUUID } from 'node:crypto';
import { and, eq } from 'drizzle-orm';
import sharp from 'sharp';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import { createDb } from '../../src/db';
import { ltTerms, media, profiles, users } from '../../src/db/schema';
import { seedBase } from '../../src/db/seed';
import { addDays, todayIn } from '../../src/lib/format';
import { ensureBucket, getObject } from '../../src/lib/r2';
import { getEnv } from '../../src/lib/env';
import { getActor, type Actor } from '../../src/server/auth/actor';
import { ForbiddenError } from '../../src/server/rbac/require';
import { acceptInvite, createInvite } from '../../src/server/services/invites';
import { mediaAccess, MediaError, uploadImage, uploadPdf } from '../../src/server/services/media';
import { insertMember } from '../../src/server/services/members';
import { draftHeroImages, setHeroImage } from '../../src/server/services/profiles';

const db = createDb(inject('dbUrl'));
let chapterId = 0;
let jpeg: Buffer;

async function person(lt = false) {
  const { userId, memberId } = await insertMember(db, {
    chapterId,
    name: 'Media Person',
    email: `media-${randomUUID()}@test.local`,
    businessName: 'M Co',
  });
  const { token } = await createInvite(db, { userId });
  await acceptInvite(db, token, 'mango river cycle tea');
  if (lt) {
    await db.insert(ltTerms).values({
      chapterId,
      userId,
      role: 'treasurer',
      startsOn: addDays(todayIn(), -1),
      endsOn: addDays(todayIn(), 9),
    });
    await db.update(users).set({ twoFactorEnabled: true }).where(eq(users.id, userId));
  }
  return { memberId, actor: (await getActor(db, userId)) as Actor };
}

beforeAll(async () => {
  ({ chapterId } = await seedBase(db, {
    chapterDomain: 'media.lvbpluto.local',
    superAdminEmail: 'owner-media@test.local',
  }));
  await ensureBucket(getEnv().R2_BUCKET_MEDIA);
  jpeg = await sharp({ create: { width: 900, height: 700, channels: 3, background: '#e3a33b' } })
    .jpeg()
    .toBuffer();
});
afterAll(() => db.$client.end());

describe('uploadImage', () => {
  it('stores WebP variants as a private draft; owner and LT can read it, others and anonymous can’t', async () => {
    const owner = await person();
    const other = await person();
    const lt = await person(true);
    const res = await uploadImage(db, owner.actor, jpeg, { kind: 'avatar', alt: 'Me at the office' });
    expect(res.url).toMatch(/^\/media\/m\/[0-9a-f-]{36}\/640\.webp$/);
    const [row] = await db.select().from(media).where(eq(media.id, res.id));
    expect(row).toMatchObject({
      kind: 'avatar',
      visibility: 'draft',
      mime: 'image/webp',
      width: 640,
      height: 640,
      ownerMemberId: owner.memberId,
    });
    const obj = await getObject(`${res.key}/320.webp`);
    expect(obj?.contentType).toBe('image/webp');

    expect(await mediaAccess(db, owner.actor, res.key)).toEqual({ cache: 'private, max-age=3600' });
    expect(await mediaAccess(db, lt.actor, res.key)).not.toBeNull();
    expect(await mediaAccess(db, other.actor, res.key)).toBeNull();
    expect(await mediaAccess(db, null, res.key)).toBeNull();
    await db.update(media).set({ visibility: 'public' }).where(eq(media.id, res.id));
    expect(await mediaAccess(db, null, res.key)).toEqual({ cache: 'public, max-age=31536000, immutable' });
  });

  it('alt text required unless decorative; decorative stored with empty alt', async () => {
    const p = await person();
    await expect(uploadImage(db, p.actor, jpeg, { kind: 'gallery' })).rejects.toThrow(
      'Describe the image, or mark it as decorative.',
    );
    const res = await uploadImage(db, p.actor, jpeg, { kind: 'gallery', decorative: true });
    const [row] = await db.select().from(media).where(eq(media.id, res.id));
    expect(row?.altText).toBe('');
  });

  it('members can’t upload to someone else’s page; the LT can', async () => {
    const a = await person();
    const b = await person();
    const lt = await person(true);
    await expect(
      uploadImage(db, a.actor, jpeg, { kind: 'logo', alt: 'Logo', memberId: b.memberId }),
    ).rejects.toThrow(ForbiddenError);
    const res = await uploadImage(db, lt.actor, jpeg, { kind: 'logo', alt: 'Logo', memberId: b.memberId });
    const [row] = await db.select().from(media).where(eq(media.id, res.id));
    expect(row?.ownerMemberId).toBe(b.memberId);
  });

  it('a .jpg that is HTML → Unsupported file, nothing stored', async () => {
    const p = await person();
    const before = await db.select().from(media).where(eq(media.ownerMemberId, p.memberId));
    await expect(
      uploadImage(db, p.actor, new TextEncoder().encode('<html><script>x</script></html>'), {
        kind: 'avatar',
        alt: 'x',
      }),
    ).rejects.toThrow(/^Unsupported file/);
    expect(await db.select().from(media).where(eq(media.ownerMemberId, p.memberId))).toHaveLength(
      before.length,
    );
  });
});

describe('hero images', () => {
  it('sets the draft avatar; wrong kind or someone else’s image is refused', async () => {
    const a = await person();
    const b = await person();
    const mine = await uploadImage(db, a.actor, jpeg, { kind: 'avatar', alt: 'A' });
    const cover = await uploadImage(db, a.actor, jpeg, { kind: 'cover', alt: 'C' });
    const theirs = await uploadImage(db, b.actor, jpeg, { kind: 'avatar', alt: 'B' });
    await expect(setHeroImage(db, a.actor, a.memberId, 'avatar', cover.id)).rejects.toThrow(MediaError);
    await expect(setHeroImage(db, a.actor, a.memberId, 'avatar', theirs.id)).rejects.toThrow(MediaError);
    await expect(setHeroImage(db, a.actor, b.memberId, 'avatar', theirs.id)).rejects.toThrow(ForbiddenError);
    await expect(setHeroImage(db, a.actor, a.memberId, 'nonsense' as 'avatar', mine.id)).rejects.toThrow(
      MediaError,
    );

    await setHeroImage(db, a.actor, a.memberId, 'avatar', mine.id);
    const [p] = await db
      .select({ avatar: profiles.avatarMediaId })
      .from(profiles)
      .where(and(eq(profiles.memberId, a.memberId), eq(profiles.state, 'draft')));
    expect(p?.avatar).toBe(mine.id);
    expect((await draftHeroImages(db, a.memberId)).avatar).toMatchObject({
      id: mine.id,
      alt: 'A',
      url: mine.url,
    });
  });
});

describe('uploadPdf', () => {
  it('checks the bytes; stores a real PDF (scan skipped locally by UPLOADS_SKIP_PDF_SCAN)', async () => {
    const p = await person();
    await expect(uploadPdf(db, p.actor, jpeg, { title: 'Brochure' })).rejects.toThrow(
      'Unsupported file. Upload a PDF.',
    );
    const pdf = new TextEncoder().encode('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF');
    const res = await uploadPdf(db, p.actor, pdf, { title: 'Brochure' });
    expect(res.url).toMatch(/^\/media\/m\/[0-9a-f-]{36}\.pdf$/);
  });
});
