/**
 * Generates the PWA icons and iOS splash screens from public/brand/logo.png (FR-APP-001, plan/11 §2).
 * The square mark is the "LVB" part of the logo, white on the brand navy. Run: pnpm pwa:assets
 */
import { mkdirSync } from 'node:fs';
import sharp from 'sharp';

const NAVY = '#0B4A6B';
const TINT = '#F3F8FB';
const out = 'public/pwa';
mkdirSync(out, { recursive: true });

// "LVB / VADODARA" block of the 1024×358 logo, recoloured white.
const mark = await sharp('public/brand/logo.png')
  .extract({ left: 0, top: 20, width: 480, height: 318 })
  .ensureAlpha()
  .linear([0, 0, 0, 1], [255, 255, 255, 0])
  .png()
  .toBuffer();

async function icon(size: number, file: string, scale: number, bg = NAVY) {
  const w = Math.round(size * scale);
  const m = await sharp(mark).resize({ width: w }).toBuffer();
  await sharp({ create: { width: size, height: size, channels: 4, background: bg } })
    .composite([{ input: m, gravity: 'center' }])
    .png()
    .toFile(`${out}/${file}`);
}

// "any" icons use most of the square; maskable ones keep the mark inside the 80% safe zone.
await icon(192, 'icon-192.png', 0.72);
await icon(512, 'icon-512.png', 0.72);
await icon(192, 'maskable-192.png', 0.56);
await icon(512, 'maskable-512.png', 0.56);
await icon(180, 'apple-touch-icon.png', 0.66);

// iOS launch screens (portrait) for current iPhones; tint background with the navy tile in the middle.
export const SPLASH = [
  { w: 1320, h: 2868, dpr: 3 }, // 16 Pro Max
  { w: 1206, h: 2622, dpr: 3 }, // 16 Pro
  { w: 1290, h: 2796, dpr: 3 }, // 14/15 Pro Max, 15/16 Plus
  { w: 1179, h: 2556, dpr: 3 }, // 14 Pro, 15, 16
  { w: 1284, h: 2778, dpr: 3 }, // 12–14 Plus/Pro Max
  { w: 1170, h: 2532, dpr: 3 }, // 12–14
  { w: 1125, h: 2436, dpr: 3 }, // X, XS, 11 Pro
  { w: 828, h: 1792, dpr: 2 }, // XR, 11
  { w: 750, h: 1334, dpr: 2 }, // SE, 8
];
const tile = await sharp(`${out}/icon-512.png`)
  .composite([
    {
      input: Buffer.from(
        '<svg width="512" height="512"><rect width="512" height="512" rx="112" fill="#fff"/></svg>',
      ),
      blend: 'dest-in',
    },
  ])
  .png()
  .toBuffer();
for (const s of SPLASH) {
  const t = await sharp(tile)
    .resize(Math.round(s.w * 0.28))
    .toBuffer();
  await sharp({ create: { width: s.w, height: s.h, channels: 4, background: TINT } })
    .composite([{ input: t, gravity: 'center' }])
    .png({ compressionLevel: 9 })
    .toFile(`${out}/splash-${s.w}x${s.h}.png`);
}
console.log(`PWA assets written to ${out}/`);
