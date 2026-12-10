import { describe, expect, it } from 'vitest';
import { buildVCard } from '../../src/lib/vcard';

/** Minimal parser: unfold, split properties. Enough to prove the card is well-formed. */
function parse(card: string) {
  const unfolded = card.replace(/\r\n /g, '');
  expect(unfolded.startsWith('BEGIN:VCARD\r\nVERSION:3.0\r\n')).toBe(true);
  expect(unfolded.endsWith('END:VCARD\r\n')).toBe(true);
  return Object.fromEntries(
    unfolded
      .trim()
      .split('\r\n')
      .map((l) => [l.slice(0, l.indexOf(':')), l.slice(l.indexOf(':') + 1)]),
  );
}

describe('buildVCard (FR-SITE-005)', () => {
  it('names, phones, escaping and address', () => {
    const p = parse(
      buildVCard({
        name: 'Riya Shah',
        org: 'Shah Interiors, Studio; Design',
        title: 'Founder',
        phones: [{ number: '+919824012345' }],
        email: 'riya@shah.in',
        url: 'https://lvbpluto.com/shah-interiors',
        address: { line1: '12 Alkapuri', city: 'Vadodara', pincode: '390007' },
      }),
    );
    expect(p.N).toBe('Shah;Riya;;;');
    expect(p.FN).toBe('Riya Shah');
    expect(p.ORG).toBe(String.raw`Shah Interiors\, Studio\; Design`);
    expect(p['TEL;TYPE=CELL,VOICE,pref']).toBe('+919824012345');
    expect(p['ADR;TYPE=WORK']).toBe(';;12 Alkapuri;Vadodara;;390007;India');
  });

  it('folds long lines at 75 octets (photo)', () => {
    const card = buildVCard({ name: 'A', org: 'B', phones: [], photoJpegBase64: 'x'.repeat(400) });
    for (const line of card.split('\r\n')) expect(Buffer.byteLength(line)).toBeLessThanOrEqual(75);
    expect(parse(card)['PHOTO;ENCODING=b;TYPE=JPEG']).toBe('x'.repeat(400));
  });
});
