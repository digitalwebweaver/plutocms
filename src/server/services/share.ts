import QRCode from 'qrcode';
import sharp, { type OverlayOptions } from 'sharp';
import type { Db } from '@/db';
import { getEnv } from '@/lib/env';
import { getObject } from '@/lib/r2';
import { buildVCard } from '@/lib/vcard';
import { pageData, type PageData } from './publishing';
import { publicMember } from './public-member';

/**
 * Sharing a member's page (FR-SITE-005/006, FR-APP-013): the public link, QR codes (pointing at the
 * permanent short link /m/<id>), the vCard and share images. Built from the *published* page only.
 */

/** The app's public origin (BETTER_AUTH_URL: http://localhost:3005 locally, https://<domain> live). */
export const publicOrigin = () => getEnv().BETTER_AUTH_URL.replace(/\/$/, '');
export const shortLink = (memberId: number) => `${publicOrigin()}/m/${memberId}`;
export const pageLink = (m: { memberId: number; slug: string | null }) =>
  m.slug ? `${publicOrigin()}/${m.slug}` : shortLink(m.memberId);

/** Published page data for a member whose page may be public; null otherwise. */
export async function publishedPage(db: Db, memberId: number, chapterId: number) {
  return (await publicMember(db, memberId, chapterId)) ? pageData(db, memberId, 'published') : null;
}

export async function qrSvg(text: string) {
  return QRCode.toString(text, { type: 'svg', margin: 2, color: { dark: '#062a3f', light: '#ffffff' } });
}
export async function qrPng(text: string, width = 1024) {
  return QRCode.toBuffer(text, {
    type: 'png',
    width,
    margin: 2,
    color: { dark: '#062a3f', light: '#ffffff' },
  });
}

/** Stored variant bytes for an image URL like /media/m/<uuid>/320.webp (smallest variant). */
async function imageBytes(img: { srcSet: string; url: string } | null) {
  if (!img) return null;
  const first = (img.srcSet.split(',')[0]?.trim().split(' ')[0] ?? img.url).replace(/^\/media\//, '');
  const obj = await getObject(first);
  if (!obj) return null;
  return Buffer.from(
    await (obj.body as { transformToByteArray: () => Promise<Uint8Array> }).transformToByteArray(),
  );
}

export async function vcardFor(d: PageData) {
  const photo = await imageBytes(d.avatar);
  return buildVCard({
    name: d.name,
    org: d.businessName,
    title: d.designation,
    phones: d.phones,
    email: d.email,
    url: pageLink(d),
    address: d.address,
    note: `Member of ${d.chapter.name}`,
    photoJpegBase64: photo
      ? (await sharp(photo).resize(240, 240).jpeg({ quality: 80 }).toBuffer()).toString('base64')
      : null,
  });
}

const xml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** Rough line wrap for SVG text (no layout engine in SVG). */
function wrap(text: string, max: number, lines: number) {
  const out: string[] = [];
  let cur = '';
  for (const w of text.split(/\s+/)) {
    if ((cur + ' ' + w).trim().length > max) {
      out.push(cur.trim());
      cur = w;
    } else cur += ` ${w}`;
  }
  if (cur.trim()) out.push(cur.trim());
  if (out.length > lines)
    out.splice(
      lines - 1,
      out.length,
      `${out
        .slice(lines - 1)
        .join(' ')
        .slice(0, max - 1)}…`,
    );
  return out;
}

/**
 * Share image (FR-APP-013): 1080×1080 for posts, 1080×1920 for WhatsApp status / stories. Navy gradient,
 * photo, name, business, tagline, QR to the short link.
 */
export async function shareImage(d: PageData, size: 'square' | 'story') {
  const W = 1080;
  const H = size === 'square' ? 1080 : 1920;
  const story = size === 'story';
  const photoSize = story ? 420 : 300;
  const photoY = story ? 260 : 120;
  const textY = photoY + photoSize + (story ? 110 : 80);
  const qrSize = story ? 360 : 240;
  const font = `'Plus Jakarta Sans','Segoe UI','Helvetica Neue',Arial,sans-serif`;
  const tagline = wrap(d.tagline ?? d.designation ?? '', story ? 34 : 40, 2);
  const svg = `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
  <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#062a3f"/><stop offset=".6" stop-color="#0b4a6b"/><stop offset="1" stop-color="#1a6e9c"/></linearGradient></defs>
  <rect width="100%" height="100%" fill="url(#g)"/>
  <circle cx="${W - 60}" cy="${H - 80}" r="360" fill="none" stroke="#ffffff" stroke-opacity=".08" stroke-width="2"/>
  <text x="${W / 2}" y="${textY}" text-anchor="middle" font-family="${font}" font-size="${story ? 76 : 64}" font-weight="800" fill="#ffffff">${xml(d.name)}</text>
  <text x="${W / 2}" y="${textY + (story ? 74 : 62)}" text-anchor="middle" font-family="${font}" font-size="${story ? 44 : 38}" font-weight="600" fill="#9fd0ec">${xml(d.businessName)}</text>
  ${tagline
    .map(
      (l, i) =>
        `<text x="${W / 2}" y="${textY + (story ? 150 : 124) + i * (story ? 52 : 46)}" text-anchor="middle" font-family="${font}" font-size="${story ? 36 : 32}" fill="#cfe0ea">${xml(l)}</text>`,
    )
    .join('')}
  <text x="${W / 2}" y="${H - (story ? 120 : 60)}" text-anchor="middle" font-family="${font}" font-size="30" font-weight="700" fill="#e3a33b">${xml(d.chapter.name)} · ${xml(pageLink(d).replace(/^https?:\/\//, ''))}</text>
</svg>`;

  const layers: OverlayOptions[] = [];
  const photo = await imageBytes(d.avatar);
  if (photo) {
    const mask = Buffer.from(
      `<svg width="${photoSize}" height="${photoSize}"><circle cx="${photoSize / 2}" cy="${photoSize / 2}" r="${photoSize / 2}" fill="#fff"/></svg>`,
    );
    const round = await sharp(photo)
      .resize(photoSize, photoSize, { fit: 'cover' })
      .composite([{ input: mask, blend: 'dest-in' }])
      .png()
      .toBuffer();
    const ring = Buffer.from(
      `<svg width="${photoSize + 16}" height="${photoSize + 16}"><circle cx="${photoSize / 2 + 8}" cy="${photoSize / 2 + 8}" r="${photoSize / 2 + 6}" fill="none" stroke="#e3a33b" stroke-width="6"/></svg>`,
    );
    layers.push(
      { input: ring, left: W / 2 - photoSize / 2 - 8, top: photoY - 8 },
      { input: round, left: W / 2 - photoSize / 2, top: photoY },
    );
  }
  const qr = await qrPng(shortLink(d.memberId), qrSize);
  const qrTop = story ? H - 120 - 70 - qrSize : textY + 124 + tagline.length * 46 + 30;
  layers.push({
    input: await sharp(qr).resize(qrSize, qrSize).toBuffer(),
    left: W / 2 - qrSize / 2,
    top: Math.min(qrTop, H - 60 - 50 - qrSize),
  });

  return sharp(Buffer.from(svg)).composite(layers).png({ compressionLevel: 9 }).toBuffer();
}
