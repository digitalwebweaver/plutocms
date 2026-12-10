/** 3G: first-party page events (FR-APP-012). */
import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import { createDb } from '../../src/db';
import { members, pageEvents } from '../../src/db/schema';
import { seedBase } from '../../src/db/seed';
import { insertMember } from '../../src/server/services/members';
import { recordEvent, referrerCategory } from '../../src/server/services/tracking';

const db = createDb(inject('dbUrl'));
let chapterId = 0;
const ctx = (ua = 'Mozilla/5.0 (Linux; Android 14) Chrome/140 Mobile') => ({
  ip: '203.0.113.9',
  userAgent: ua,
  ownHost: 'lvbpluto.com',
  chapterId,
});

beforeAll(async () => {
  ({ chapterId } = await seedBase(db, {
    chapterDomain: 'track.lvbpluto.local',
    superAdminEmail: 'owner-track@test.local',
  }));
});
afterAll(() => db.$client.end());

describe('tracking', () => {
  it('referrer categories', () => {
    expect(referrerCategory(undefined, 'lvbpluto.com')).toBe('direct');
    expect(referrerCategory('https://www.google.com/search?q=x', 'lvbpluto.com')).toBe('search');
    expect(referrerCategory('https://wa.me/', 'lvbpluto.com')).toBe('social');
    expect(referrerCategory('https://lvbpluto.com/members', 'lvbpluto.com')).toBe('chapter');
    expect(referrerCategory('https://chatgpt.com/', 'lvbpluto.com')).toBe('ai');
    expect(referrerCategory('https://example.org/x', 'lvbpluto.com')).toBe('other');
  });

  it('records views and taps for published pages only; no bots; hashed visitor, no IP stored', async () => {
    const { memberId } = await insertMember(db, {
      chapterId,
      name: 'T',
      email: `t-${randomUUID()}@test.local`,
      businessName: 'T Co',
    });
    expect(await recordEvent(db, { m: memberId, t: 'view' }, ctx())).toBe(false); // not published
    await db.update(members).set({ publishedAt: new Date() }).where(eq(members.id, memberId));
    expect(await recordEvent(db, { m: memberId, t: 'view', r: 'https://www.google.com/' }, ctx())).toBe(true);
    expect(await recordEvent(db, { m: memberId, t: 'whatsapp' }, ctx())).toBe(true);
    expect(await recordEvent(db, { m: memberId, t: 'view' }, ctx('Googlebot/2.1'))).toBe(false);
    await expect(recordEvent(db, { m: memberId, t: 'hack' }, ctx())).rejects.toThrow();
    const rows = await db.select().from(pageEvents).where(eq(pageEvents.memberId, memberId));
    expect(rows.map((r) => [r.type, r.referrerCategory])).toEqual([
      ['view', 'search'],
      ['whatsapp', null],
    ]);
    expect(rows[0]?.visitorHash).toMatch(/^[0-9a-f]{64}$/);
    expect(JSON.stringify(rows)).not.toContain('203.0.113');
  });
});
