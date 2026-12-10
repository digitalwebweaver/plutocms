import sharp from 'sharp';
import { beforeAll, describe, expect, it } from 'vitest';
import { MAX_IMAGE_BYTES, MediaError, mediaUrls, processImage, sniff } from '../../src/server/services/media';

/** An ~8 MB camera-style JPEG: 4032×3024, fine detail, EXIF with GPS and an orientation tag. */
let phone: Buffer;
beforeAll(async () => {
  const w = 4032;
  const h = 3024;
  const noise = Buffer.alloc(w * h * 3);
  for (let i = 0; i < noise.length; i += 3) {
    const x = (i / 3) % w;
    const y = Math.floor(i / 3 / w);
    const n = (Math.random() * 90) | 0;
    noise[i] = ((x / w) * 200 + n) & 255;
    noise[i + 1] = ((y / h) * 200 + n) & 255;
    noise[i + 2] = (120 + n) & 255;
  }
  phone = await sharp(noise, { raw: { width: w, height: h, channels: 3 } })
    .jpeg({ quality: 97 })
    .withExif({
      IFD0: { Make: 'TestPhone', Orientation: '1' },
      IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '22/1 18/1 0/1' },
    })
    .toBuffer();
}, 60_000);

describe('sniff', () => {
  it('recognises formats by their bytes, not the name', async () => {
    expect(sniff(phone)).toBe('jpeg');
    expect(
      sniff(
        await sharp({ create: { width: 4, height: 4, channels: 3, background: '#fff' } })
          .png()
          .toBuffer(),
      ),
    ).toBe('png');
    expect(sniff(new TextEncoder().encode('%PDF-1.7\n'))).toBe('pdf');
    expect(sniff(new TextEncoder().encode('<html><script>alert(1)</script>'))).toBeNull();
    expect(sniff(new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"/>'))).toBeNull();
  });
});

describe('processImage (FR-APP-009, NFR-SEC-006)', () => {
  it('8 MB phone JPEG → WebP variants, largest ≤ 400 KB, no EXIF/GPS', { timeout: 60_000 }, async () => {
    expect(phone.length).toBeGreaterThan(6 * 1024 * 1024);
    expect((await sharp(phone).metadata()).exif).toBeDefined();
    const variants = await processImage(phone, 'cover');
    expect(variants.map((v) => v.name)).toEqual(['640', '1280', '1920', 'og']);
    for (const v of variants) {
      const meta = await sharp(v.bytes).metadata();
      expect(meta.format).toBe('webp');
      expect(meta.exif).toBeUndefined();
      expect(meta.width).toBe(v.width);
      expect(v.bytes.length).toBeLessThanOrEqual(400 * 1024);
    }
    expect(variants[2]).toMatchObject({ width: 1920, height: 640 }); // 3:1 cover crop
    expect(variants[3]).toMatchObject({ width: 1200, height: 630 });
  });

  it('avatar: square, applies the crop, never upscales', async () => {
    const small = await sharp({ create: { width: 500, height: 400, channels: 3, background: '#0b4a6b' } })
      .jpeg()
      .toBuffer();
    const v = await processImage(small, 'avatar', { x: 50, y: 0, width: 400, height: 400 });
    expect(v.map((x) => [x.name, x.width, x.height])).toEqual([['320', 320, 320]]);
    await expect(processImage(small, 'avatar', { x: 200, y: 0, width: 400, height: 400 })).rejects.toThrow(
      'The crop is outside the photo.',
    );
  });

  it('a .jpg that is really HTML or SVG → "Unsupported file"', async () => {
    for (const fake of [
      '<html><body>hi</body></html>',
      '<svg xmlns="http://www.w3.org/2000/svg"><script/></svg>',
    ]) {
      await expect(processImage(new TextEncoder().encode(fake), 'avatar')).rejects.toThrow(
        /^Unsupported file/,
      );
    }
  });

  it('damaged JPEG → "Unsupported file", not a crash', async () => {
    const broken = Buffer.concat([phone.subarray(0, 2000), Buffer.alloc(5000)]);
    await expect(processImage(broken, 'gallery')).rejects.toThrow(MediaError);
  });

  it('over 10 MB → rejected', async () => {
    const big = new Uint8Array(MAX_IMAGE_BYTES + 1);
    big.set([0xff, 0xd8, 0xff]);
    await expect(processImage(big, 'gallery')).rejects.toThrow('Images can be up to 10 MB.');
  });
});

describe('mediaUrls', () => {
  it('srcset lists only the widths that exist', () => {
    expect(mediaUrls({ r2Key: 'm/abc', kind: 'avatar', width: 640 })).toMatchObject({
      url: '/media/m/abc/640.webp',
      srcSet: '/media/m/abc/320.webp 320w, /media/m/abc/640.webp 640w',
    });
    expect(mediaUrls({ r2Key: 'm/x', kind: 'avatar', width: 200 }).url).toBe('/media/m/x/200.webp');
  });
});
