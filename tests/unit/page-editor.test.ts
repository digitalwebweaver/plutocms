import { describe, expect, it } from 'vitest';
import { sanitizeRich, SECTION_SCHEMAS } from '../../src/server/services/page-editor';

describe('sanitizeRich (requirements/03 allow-list)', () => {
  it('removes scripts, event handlers, styles and javascript: links', () => {
    const out = sanitizeRich(
      '<p onclick="x()">Hi <script>alert(1)</script><img src=x onerror=alert(1)><a href="javascript:alert(1)">x</a></p><style>p{}</style>',
    );
    expect(out).not.toMatch(/script|onclick|onerror|<img|javascript:|<style/i);
    expect(out).toContain('Hi');
  });

  it('keeps formatting; links get nofollow noopener and open in a new tab', () => {
    expect(sanitizeRich('<div><b>Bold</b> <i>it</i></div><ul><li>a</li></ul>')).toBe(
      '<p><strong>Bold</strong> <em>it</em></p><ul><li>a</li></ul>',
    );
    expect(sanitizeRich('<a href="https://x.in" rel="me">site</a>')).toBe(
      '<a href="https://x.in" rel="nofollow noopener" target="_blank">site</a>',
    );
  });

  it('empty editor content becomes empty', () => {
    expect(sanitizeRich('<p><br></p>')).toBe('');
    expect(sanitizeRich('<div></div>')).toBe('');
  });
});

describe('section schemas', () => {
  it('quick actions: phones normalised to +91, max 3, https booking link', () => {
    const ok = SECTION_SCHEMAS.quick_actions.parse({
      phones: [{ number: '98240 12345', public: true, whatsapp: true }],
      email: 'Hi@Example.in',
      emailPublic: true,
      bookingUrl: 'https://cal.com/x',
    });
    expect(ok.phones[0]?.number).toBe('+919824012345');
    expect(ok.email).toBe('hi@example.in');
    expect(() => SECTION_SCHEMAS.quick_actions.parse({ phones: [{ number: '12' }] })).toThrow('valid');
    expect(() => SECTION_SCHEMAS.quick_actions.parse({ phones: [], bookingUrl: 'http://x.in' })).toThrow(
      'https',
    );
    expect(() =>
      SECTION_SCHEMAS.quick_actions.parse({ phones: Array(4).fill({ number: '9824012345' }) }),
    ).toThrow('Up to 3');
  });

  it('about business: rich text sanitised, lists de-duplicated, year range', () => {
    const v = SECTION_SCHEMAS.about_business.parse({
      aboutBusiness: '<p>We build<script>x</script></p>',
      foundedYear: '1998',
      serviceAreas: ['Vadodara', 'Vadodara', 'Anand'],
    });
    expect(v).toMatchObject({
      aboutBusiness: '<p>We build</p>',
      foundedYear: 1998,
      serviceAreas: ['Vadodara', 'Anand'],
    });
    expect(() => SECTION_SCHEMAS.about_business.parse({ foundedYear: '3020' })).toThrow();
  });

  it('contact: PIN is 6 digits; closing after opening', () => {
    expect(() => SECTION_SCHEMAS.contact.parse({ address: { pincode: '39000' }, hours: [] })).toThrow(
      '6 digits',
    );
    expect(() =>
      SECTION_SCHEMAS.contact.parse({ address: {}, hours: [{ day: 1, open: '18:00', close: '09:00' }] }),
    ).toThrow('Closing time');
    expect(
      SECTION_SCHEMAS.contact.parse({
        address: { pincode: '390007' },
        hours: [{ day: 0, open: '18:00', close: '09:00', closed: true }],
      }).hours,
    ).toHaveLength(1);
  });
});

describe('videoId', () => {
  it('accepts YouTube and Instagram, nothing else', async () => {
    const { videoId } = await import('../../src/server/services/page-sections');
    expect(videoId('https://www.youtube.com/watch?v=dQw4w9WgXcQ')).toEqual({
      provider: 'youtube',
      id: 'dQw4w9WgXcQ',
    });
    expect(videoId('https://youtu.be/dQw4w9WgXcQ')).toEqual({ provider: 'youtube', id: 'dQw4w9WgXcQ' });
    expect(videoId('https://youtube.com/shorts/dQw4w9WgXcQ')).toEqual({
      provider: 'youtube',
      id: 'dQw4w9WgXcQ',
    });
    expect(videoId('https://www.instagram.com/reel/Cx1abc/')).toEqual({
      provider: 'instagram',
      id: 'Cx1abc',
    });
    expect(videoId('http://youtu.be/dQw4w9WgXcQ')).toBeNull();
    expect(videoId('https://vimeo.com/1')).toBeNull();
    expect(videoId('javascript:alert(1)')).toBeNull();
  });
});

describe('hero schema', () => {
  it('accepts no accent (default) and a hex accent; rejects anything else', () => {
    expect(
      SECTION_SCHEMAS.hero.parse({ designation: 'Founder', tagline: '', themeAccent: null }).themeAccent,
    ).toBeNull();
    expect(SECTION_SCHEMAS.hero.parse({ themeAccent: '#1F7A3A' }).themeAccent).toBe('#1F7A3A');
    expect(() => SECTION_SCHEMAS.hero.parse({ themeAccent: 'red; background:url(x)' })).toThrow();
  });
});
