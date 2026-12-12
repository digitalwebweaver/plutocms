import { randomUUID } from 'node:crypto';
import { and, eq } from 'drizzle-orm';
import sharp, { type Metadata, type Sharp } from 'sharp';
import { z } from 'zod';
import type { Db } from '@/db';
import { media, mediaKinds, members } from '@/db/schema';
import { clamScan } from '@/lib/clamav';
import { getEnv } from '@/lib/env';
import { KIND_ASPECT, MAX_IMAGE_BYTES, MAX_PDF_BYTES } from '@/lib/media-kinds';
import { putObject } from '@/lib/r2';
import type { Actor } from '@/server/auth/actor';
import { hasPermission, requirePermission } from '@/server/rbac/require';
import { audit } from './audit';

/**
 * Uploads (FR-APP-009, NFR-SEC-006, NFR-PERF-005). The browser never writes to storage: files come to
 * the app, are checked by their bytes (not name or MIME), images are re-encoded to WebP without
 * metadata, and every size is written once so public pages never resize on the fly.
 */

export { MAX_IMAGE_BYTES, MAX_PDF_BYTES };
const MAX_VARIANT_BYTES = 400 * 1024;

// Re-encoding is CPU-heavy: two threads keep one upload from slowing every other request on the server.
sharp.concurrency(2);

export type MediaKind = (typeof mediaKinds)[number];
export type ImageKind = Exclude<MediaKind, 'pdf'>;

/** Crop aspect (width / height; null = keep the photo's own) and the widths written for each kind. */
export const KIND_SPEC: Record<ImageKind, { aspect: number | null; widths: number[]; og?: boolean }> = {
  avatar: { aspect: KIND_ASPECT.avatar, widths: [320, 640] },
  logo: { aspect: KIND_ASPECT.logo, widths: [320, 640] },
  cover: { aspect: KIND_ASPECT.cover, widths: [640, 1280, 1920], og: true },
  service: { aspect: KIND_ASPECT.service, widths: [320, 640, 1280] },
  gallery: { aspect: KIND_ASPECT.gallery, widths: [320, 640, 1280, 1920] },
  certificate: { aspect: KIND_ASPECT.certificate, widths: [320, 640, 1280] },
};

export class MediaError extends Error {
  name = 'MediaError';
}

/** File type from the first bytes. Anything else (HTML, SVG, scripts, renamed files) is refused. */
export function sniff(b: Uint8Array): 'jpeg' | 'png' | 'webp' | 'heif' | 'pdf' | null {
  const ascii = (from: number, to: number) => String.fromCharCode(...b.subarray(from, to));
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpeg';
  if (b[0] === 0x89 && ascii(1, 4) === 'PNG') return 'png';
  if (ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') return 'webp';
  // HEIC/HEIF/AVIF: ISO box "ftyp" at offset 4 with an image brand.
  if (ascii(4, 8) === 'ftyp' && /^(heic|heix|hevc|mif1|msf1|avif|avis)$/.test(ascii(8, 12))) return 'heif';
  if (ascii(0, 5) === '%PDF-') return 'pdf';
  return null;
}

export const cropInput = z
  .object({
    x: z.number().int().min(0),
    y: z.number().int().min(0),
    width: z.number().int().min(16),
    height: z.number().int().min(16),
  })
  .optional();
export type Crop = z.infer<typeof cropInput>;

export type Variant = { name: string; width: number; height: number; bytes: Uint8Array };

async function webp(img: Sharp) {
  // Lower the quality until the file fits the budget (photos with fine detail).
  for (const quality of [80, 72, 64, 56]) {
    const out = await img.clone().webp({ quality, effort: 4 }).toBuffer();
    if (out.length <= MAX_VARIANT_BYTES || quality === 56) return out;
  }
  throw new Error('unreachable');
}

/** Decode, auto-rotate, crop and write every variant as WebP. Metadata (EXIF, GPS) is never copied. */
export async function processImage(bytes: Uint8Array, kind: ImageKind, crop?: Crop): Promise<Variant[]> {
  if (bytes.length > MAX_IMAGE_BYTES) throw new MediaError('Images can be up to 10 MB.');
  const type = sniff(bytes);
  if (!type || type === 'pdf') throw new MediaError('Unsupported file. Use a JPEG, PNG, WebP or HEIC photo.');
  let base: Sharp;
  let meta: Metadata;
  try {
    // limitInputPixels guards against decompression bombs; rotate() applies the camera orientation.
    base = sharp(bytes, { limitInputPixels: 60_000_000, failOn: 'error' }).rotate();
    meta = await base.metadata();
  } catch {
    throw new MediaError(
      type === 'heif'
        ? 'This HEIC photo can’t be read here. In iPhone Settings → Camera → Formats choose “Most Compatible”, or upload a JPEG.'
        : 'Unsupported file. This image looks damaged.',
    );
  }
  const W = meta.autoOrient?.width ?? meta.width ?? 0; // size after rotation
  const H = meta.autoOrient?.height ?? meta.height ?? 0;
  const spec = KIND_SPEC[kind];
  if (!W || !H) throw new MediaError('Unsupported file. This image looks damaged.');

  let rect = crop ?? { x: 0, y: 0, width: W, height: H };
  if (rect.x + rect.width > W || rect.y + rect.height > H)
    throw new MediaError('The crop is outside the photo.');
  if (!crop && spec.aspect) {
    // No crop sent: centre crop to the kind's aspect.
    const w = Math.min(W, Math.round(H * spec.aspect));
    const h = Math.min(H, Math.round(w / spec.aspect));
    rect = { x: Math.round((W - w) / 2), y: Math.round((H - h) / 2), width: w, height: h };
  }
  const cropped = base.clone().extract({ left: rect.x, top: rect.y, width: rect.width, height: rect.height });

  // Never upscale: keep the widths the crop can fill, and always at least the smallest.
  const widths = spec.widths.filter((w) => w <= rect.width);
  if (!widths.length) widths.push(Math.min(rect.width, spec.widths[0] ?? 320));
  const variants: Variant[] = [];
  try {
    await encodeAll();
  } catch {
    // metadata() reads only the header; a file damaged further in fails while decoding.
    throw new MediaError('Unsupported file. This image looks damaged.');
  }
  return variants;

  async function encodeAll() {
    for (const w of widths) {
      const out = await webp(cropped.clone().resize({ width: w }));
      variants.push({
        name: String(w),
        width: w,
        height: Math.round((w * rect.height) / rect.width),
        bytes: out,
      });
    }
    if (spec.og) {
      const out = await webp(cropped.clone().resize({ width: 1200, height: 630, fit: 'cover' }));
      variants.push({ name: 'og', width: 1200, height: 630, bytes: out });
    }
  }
}

/** Whose page an upload belongs to: the actor's own unless an LT member uploads for another member. */
async function ownerFor(db: Db, actor: Actor | null, memberId?: number) {
  const target = memberId ?? actor?.memberId ?? null;
  if (!target) throw new MediaError('Uploads belong to a member page.');
  const me = await requirePermission(db, actor, 'profile.edit.own', { memberId: target });
  const [m] = await db
    .select({ id: members.id })
    .from(members)
    .where(and(eq(members.id, target), eq(members.chapterId, me.chapterId)));
  if (!m) throw new MediaError('Member not found.');
  return { me, memberId: target };
}

const imageMeta = z.object({
  kind: z.enum(mediaKinds).exclude(['pdf']),
  alt: z.string().trim().max(255).optional(),
  decorative: z.boolean().default(false),
  crop: cropInput,
  memberId: z.number().int().positive().optional(),
  /** Chapter page photos (home, events, leaders): public at once, owned by no member. */
  chapter: z.boolean().default(false),
});

/**
 * Store an uploaded image (draft until the page is published). Alt text is required unless the image
 * is marked decorative (FR-APP-009, FR-SEO-004); decorative images are stored with alt ''.
 */
export async function uploadImage(db: Db, actor: Actor | null, bytes: Uint8Array, raw: unknown) {
  const input = imageMeta.parse(raw);
  if (!input.decorative && !input.alt) throw new MediaError('Describe the image, or mark it as decorative.');
  const { me, memberId } = input.chapter
    ? { me: await requirePermission(db, actor, 'chapter_home.edit'), memberId: null }
    : await ownerFor(db, actor, input.memberId);
  const variants = await processImage(bytes, input.kind, input.crop);
  const key = `m/${randomUUID()}`;
  for (const v of variants) await putObject(`${key}/${v.name}.webp`, v.bytes, 'image/webp');
  const largest = variants.filter((v) => v.name !== 'og').at(-1) as Variant;
  const [res] = await db.insert(media).values({
    chapterId: me.chapterId,
    ownerMemberId: memberId,
    kind: input.kind,
    r2Key: key,
    width: largest.width,
    height: largest.height,
    bytes: largest.bytes.length,
    mime: 'image/webp',
    altText: input.decorative ? '' : (input.alt ?? ''),
    // Chapter photos show as soon as the block is saved; member photos wait for their page's publish.
    ...(input.chapter && { visibility: 'public' as const }),
  });
  await audit(db, {
    chapterId: me.chapterId,
    actorUserId: me.userId,
    action: 'media.uploaded',
    targetType: 'media',
    targetId: res.insertId,
    after: { kind: input.kind, memberId, chapter: input.chapter, variants: variants.map((v) => v.name) },
  });
  return { id: res.insertId, key, ...mediaUrls({ r2Key: key, kind: input.kind, width: largest.width }) };
}

/** PDFs (brochures, certificates): checked by bytes, scanned by ClamAV, stored as-is. */
export async function uploadPdf(db: Db, actor: Actor | null, bytes: Uint8Array, raw: unknown) {
  const input = z
    .object({
      title: z.string().trim().min(2, 'Give the PDF a title').max(255),
      memberId: z.number().int().positive().optional(),
    })
    .parse(raw);
  if (bytes.length > MAX_PDF_BYTES) throw new MediaError('PDFs can be up to 20 MB.');
  if (sniff(bytes) !== 'pdf') throw new MediaError('Unsupported file. Upload a PDF.');
  const { me, memberId } = await ownerFor(db, actor, input.memberId);
  const env = getEnv();
  if (env.CLAMAV_HOST) {
    const result = await clamScan(bytes, env.CLAMAV_HOST, env.CLAMAV_PORT);
    if (result !== 'clean') {
      await audit(db, {
        chapterId: me.chapterId,
        actorUserId: me.userId,
        action: 'media.rejected_virus',
        after: { memberId, virus: result },
      });
      throw new MediaError('This PDF was blocked by the virus scan.');
    }
  } else if (!env.UPLOADS_SKIP_PDF_SCAN) {
    throw new MediaError('PDF uploads are switched off until virus scanning is set up.');
  }
  const key = `m/${randomUUID()}.pdf`;
  await putObject(key, bytes, 'application/pdf');
  const [res] = await db.insert(media).values({
    chapterId: me.chapterId,
    ownerMemberId: memberId,
    kind: 'pdf',
    r2Key: key,
    bytes: bytes.length,
    mime: 'application/pdf',
    altText: input.title,
  });
  await audit(db, {
    chapterId: me.chapterId,
    actorUserId: me.userId,
    action: 'media.uploaded',
    targetType: 'media',
    targetId: res.insertId,
    after: { kind: 'pdf', memberId, scanned: !!env.CLAMAV_HOST },
  });
  return { id: res.insertId, key, url: `/media/${key}` };
}

/** URLs for <img srcset> (NFR-PERF-005); the browser picks the size. */
export function mediaUrls(m: { r2Key: string; kind: MediaKind; width: number | null }) {
  if (m.kind === 'pdf') return { url: `/media/${m.r2Key}`, srcSet: '' };
  const spec = KIND_SPEC[m.kind];
  const widths = spec.widths.filter((w) => w <= (m.width ?? 0));
  if (!widths.length && m.width) widths.push(m.width);
  return {
    url: `/media/${m.r2Key}/${widths.at(-1)}.webp`,
    srcSet: widths.map((w) => `/media/${m.r2Key}/${w}.webp ${w}w`).join(', '),
    og: spec.og ? `/media/${m.r2Key}/og.webp` : undefined,
  };
}

/**
 * Who may fetch a stored file: public media → anyone; drafts → the owning member, or the LT and
 * Super Admin (they edit every member's page). Returns the cache policy to send.
 */
export async function mediaAccess(db: Db, actor: Actor | null, key: string) {
  const [m] = await db
    .select({
      id: media.id,
      chapterId: media.chapterId,
      owner: media.ownerMemberId,
      visibility: media.visibility,
    })
    .from(media)
    .where(eq(media.r2Key, key));
  if (!m) return null;
  if (m.visibility === 'public') return { cache: 'public, max-age=31536000, immutable' };
  if (!actor || actor.chapterId !== m.chapterId) return null;
  if (actor.memberId === m.owner || (await hasPermission(db, actor, 'profile.edit.any')))
    return { cache: 'private, max-age=3600' };
  return null;
}
