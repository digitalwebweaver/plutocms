/**
 * Photos from the content blocks are plain URLs (often full-size files on the old site, D71). This routes
 * them through Next's image optimizer: resized per screen and served as WebP, cached on the server.
 * Widths must be in next.config `images.deviceSizes`/`imageSizes`. Already-sized media (our own /media
 * variants with a srcSet) don't need it.
 */
/**
 * Full-width hero photos: phones get at most 2x sharpness (70vw of a 390px screen × 3 = 819 → the 828 file,
 * not 1200), and a lower quality that still looks clean in AVIF. The preload must use the same values.
 */
export const HERO_SIZES = '(max-width: 640px) 70vw, 100vw';
export const HERO_QUALITY = 60;

export const IMG_WIDTHS = {
  hero: [640, 828, 1080, 1200, 1920],
  card: [384, 640, 828],
  face: [128, 256, 384],
};

/** A photo uploaded to our own storage (chapter page uploads): `/media/m/<uuid>/<largest width>.webp`. */
const OWN = /^(\/media\/m\/[0-9a-f-]{36})\/(\d{2,4})\.webp$/;
/** Widths written for uploaded chapter photos (KIND_SPEC.gallery in services/media.ts). */
const OWN_WIDTHS = [320, 640, 1280, 1920];

export function optimized(url: string | undefined | null, widths: number[], quality = 70) {
  if (!url || url.startsWith('data:') || url.endsWith('.svg'))
    return { src: url ?? undefined, srcSet: undefined };
  const own = OWN.exec(url);
  if (own) {
    // Already resized and in WebP when uploaded: offer the stored sizes, no second conversion.
    const max = Number(own[2]);
    const have = OWN_WIDTHS.filter((w) => w <= max);
    if (!have.includes(max)) have.push(max);
    const near = have.find((w) => w >= (widths[Math.min(1, widths.length - 1)] ?? 640)) ?? max;
    return {
      src: `${own[1]}/${near}.webp`,
      srcSet: have.map((w) => `${own[1]}/${w}.webp ${w}w`).join(', '),
    };
  }
  const at = (w: number) => `/_next/image?url=${encodeURIComponent(url)}&w=${w}&q=${quality}`;
  return {
    src: at(widths[Math.min(1, widths.length - 1)] ?? widths[0] ?? 640),
    srcSet: widths.map((w) => `${at(w)} ${w}w`).join(', '),
  };
}
