/** 3E acceptance: publish validation, snapshot + versions (last 10), restore, first-publish approval hook, completeness. */
import { randomUUID } from 'node:crypto';
import { and, eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import { createDb } from '../../src/db';
import { approvals, media, members, profiles, profileVersions, users } from '../../src/db/schema';
import { seedBase } from '../../src/db/seed';
import { getActor, type Actor } from '../../src/server/auth/actor';
import { ForbiddenError } from '../../src/server/rbac/require';
import { setSetting } from '../../src/server/settings';
import { acceptInvite, createInvite } from '../../src/server/services/invites';
import { insertMember } from '../../src/server/services/members';
import { saveSection, saveService } from '../../src/server/services/page-editor';
import { saveOptional, setSectionVisible } from '../../src/server/services/page-sections';
import { setHeroImage } from '../../src/server/services/profiles';
import {
  collect,
  listVersions,
  pageData,
  publish,
  publishState,
  restoreVersion,
} from '../../src/server/services/publishing';

const db = createDb(inject('dbUrl'));
let chapterId = 0;
let admin: Actor;

async function person() {
  const { userId, memberId } = await insertMember(db, {
    chapterId,
    name: `Pub ${randomUUID().slice(0, 4)}`,
    email: `pub-${randomUUID()}@test.local`,
    businessName: 'Pub Co',
  });
  const { token } = await createInvite(db, { userId });
  await acceptInvite(db, token, 'mango river cycle tea');
  return { memberId, userId, actor: (await getActor(db, userId)) as Actor };
}

async function avatar(memberId: number) {
  const [r] = await db.insert(media).values({
    chapterId,
    ownerMemberId: memberId,
    kind: 'avatar',
    r2Key: `m/${randomUUID()}`,
    width: 640,
    altText: 'Me',
  });
  return r.insertId;
}

/** Fill every required section. */
async function complete(m: { memberId: number; actor: Actor }) {
  await setHeroImage(db, m.actor, m.memberId, 'avatar', await avatar(m.memberId));
  await saveSection(db, m.actor, m.memberId, 'hero', {
    designation: 'Founder',
    tagline: 'Homes that breathe',
  });
  await saveSection(db, m.actor, m.memberId, 'quick_actions', {
    phones: [{ number: '9824099999', public: true }],
  });
  await saveSection(db, m.actor, m.memberId, 'about_business', {
    aboutBusiness: '<p>We design calm, practical homes for families across Vadodara since 1998.</p>',
  });
  await saveSection(db, m.actor, m.memberId, 'about_member', {
    aboutMember: '<p>Architect, twenty years in practice.</p>',
  });
  await saveService(db, m.actor, m.memberId, null, { title: 'Interior design' });
  await saveSection(db, m.actor, m.memberId, 'contact', {
    address: { line1: '12 Alkapuri', city: 'Vadodara' },
    hours: [],
  });
}

function must<T>(x: T | undefined | null): T {
  if (x === undefined || x === null) throw new Error('missing');
  return x;
}

const row = async (memberId: number, state: 'draft' | 'published') =>
  (
    await db
      .select()
      .from(profiles)
      .where(and(eq(profiles.memberId, memberId), eq(profiles.state, state)))
  )[0];

beforeAll(async () => {
  ({ chapterId } = await seedBase(db, {
    chapterDomain: 'publish.lvbpluto.local',
    superAdminEmail: 'owner-publish@test.local',
  }));
  const [sa] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, 'owner-publish@test.local'));
  await db
    .update(users)
    .set({ twoFactorEnabled: true, status: 'active' })
    .where(eq(users.id, sa?.id ?? ''));
  admin = (await getActor(db, sa?.id ?? '')) as Actor;
  await setSetting(db, admin, 'approvals', 'firstPublish', false);
});
afterAll(() => db.$client.end());

describe('publish', () => {
  it('missing required sections → list of problems with sections; nothing published', async () => {
    const m = await person();
    const res = await publish(db, m.actor, m.memberId);
    expect(res.status).toBe('invalid');
    expect(res.status === 'invalid' && res.problems.map((p) => p.section)).toEqual(
      expect.arrayContaining([
        'hero',
        'quick_actions',
        'about_business',
        'about_member',
        'services',
        'contact',
      ]),
    );
    expect(await row(m.memberId, 'published')).toBeUndefined();
    expect(
      await db.select().from(profileVersions).where(eq(profileVersions.memberId, m.memberId)),
    ).toHaveLength(0);
  });

  it('valid draft → published row equals draft, version saved, media public, member marked live', async () => {
    const m = await person();
    await complete(m);
    expect((await publish(db, m.actor, m.memberId)).status).toBe('published');
    const draft = await row(m.memberId, 'draft');
    const published = await row(m.memberId, 'published');
    expect(await collect(db, must(published))).toEqual(await collect(db, must(draft)));
    expect(
      await db.select().from(profileVersions).where(eq(profileVersions.memberId, m.memberId)),
    ).toHaveLength(1);
    const [av] = await db
      .select({ v: media.visibility })
      .from(media)
      .where(eq(media.id, must(draft).avatarMediaId ?? 0));
    expect(av?.v).toBe('public');
    expect(
      (await db.select({ p: members.publishedAt }).from(members).where(eq(members.id, m.memberId)))[0]?.p,
    ).not.toBeNull();
    expect(await publishState(db, m.actor, m.memberId)).toMatchObject({ live: true, changed: false });
  });

  it('editing after publish: public stays until the next publish', async () => {
    const m = await person();
    await complete(m);
    await publish(db, m.actor, m.memberId);
    await saveSection(db, m.actor, m.memberId, 'hero', { designation: 'Principal', tagline: 'New line' });
    expect((await pageData(db, m.memberId, 'published'))?.tagline).toBe('Homes that breathe');
    expect((await publishState(db, m.actor, m.memberId)).changed).toBe(true);
  });

  it('11th publish keeps the newest 10 versions', async () => {
    const m = await person();
    await complete(m);
    for (let i = 0; i < 11; i++) {
      await saveSection(db, m.actor, m.memberId, 'hero', { designation: `v${i}`, tagline: 't' });
      await publish(db, m.actor, m.memberId);
    }
    const versions = await listVersions(db, m.actor, m.memberId);
    expect(versions).toHaveLength(10);
    const designations = await Promise.all(
      versions.map(async (v) => {
        const [x] = await db
          .select({ s: profileVersions.snapshot })
          .from(profileVersions)
          .where(eq(profileVersions.id, v.id));
        return (x?.s as { profile: { designation: string } }).profile.designation;
      }),
    );
    expect(designations).not.toContain('v0');
    expect(designations).toContain('v10');
  });

  it('restore a version → draft equals that snapshot; the public page is unchanged until publish', async () => {
    const m = await person();
    await complete(m);
    for (const d of ['First', 'Second', 'Third']) {
      await saveSection(db, m.actor, m.memberId, 'hero', { designation: d, tagline: 't' });
      await publish(db, m.actor, m.memberId);
    }
    const versions = await listVersions(db, m.actor, m.memberId); // newest first
    const first = must(versions.at(-1));
    await restoreVersion(db, m.actor, m.memberId, first.id);
    expect((await row(m.memberId, 'draft'))?.designation).toBe('First');
    expect((await row(m.memberId, 'published'))?.designation).toBe('Third');
  });

  it('first publish waits for LT approval when the setting is on', async () => {
    await setSetting(db, admin, 'approvals', 'firstPublish', true);
    try {
      const m = await person();
      await complete(m);
      expect((await publish(db, m.actor, m.memberId)).status).toBe('pending');
      expect(await row(m.memberId, 'published')).toBeUndefined();
      const pending = await db
        .select()
        .from(approvals)
        .where(and(eq(approvals.memberId, m.memberId), eq(approvals.status, 'pending')));
      expect(pending).toHaveLength(1);
      expect(pending[0]?.type).toBe('first_publish');
      expect((await publishState(db, m.actor, m.memberId)).pendingApproval).toBe(true);
      // Publishing again replaces the request.
      await publish(db, m.actor, m.memberId);
      expect(
        await db
          .select()
          .from(approvals)
          .where(and(eq(approvals.memberId, m.memberId), eq(approvals.status, 'pending'))),
      ).toHaveLength(1);
    } finally {
      await setSetting(db, admin, 'approvals', 'firstPublish', false);
    }
  });

  it('going live closes a first-publish request that is still waiting', async () => {
    await setSetting(db, admin, 'approvals', 'firstPublish', true);
    const m = await person();
    await complete(m);
    try {
      expect((await publish(db, m.actor, m.memberId)).status).toBe('pending');
    } finally {
      await setSetting(db, admin, 'approvals', 'firstPublish', false);
    }
    expect((await publish(db, m.actor, m.memberId)).status).toBe('published');
    const rows = await db.select().from(approvals).where(eq(approvals.memberId, m.memberId));
    expect(rows.map((r) => [r.status, r.reason])).toEqual([['rejected', 'Published directly']]);
  });

  it('another member can’t publish your page', async () => {
    const a = await person();
    const b = await person();
    await expect(publish(db, a.actor, b.memberId)).rejects.toThrow(ForbiddenError);
  });
});

describe('completeness (FR-APP-011)', () => {
  it('only required fields → under 100% with specific tips; adding extras raises it', async () => {
    const m = await person();
    await complete(m);
    const before = (await publishState(db, m.actor, m.memberId)).completeness;
    expect(before.percent).toBe(60);
    expect(before.tips.map((t) => t.label)).toEqual(
      expect.arrayContaining(['Add 3 gallery photos', 'Add an FAQ', 'Add a cover banner']),
    );
    await setSectionVisible(db, m.actor, m.memberId, 'who_i_want_to_meet', true);
    await saveOptional(db, m.actor, m.memberId, 'who_i_want_to_meet', {
      idealClient: 'Families building a home',
    });
    const after = (await publishState(db, m.actor, m.memberId)).completeness;
    expect(after.percent).toBe(64);
    const [mm] = await db.select({ c: members.completeness }).from(members).where(eq(members.id, m.memberId));
    expect(mm?.c).toBe(64);
  });
});

describe('pageData privacy', () => {
  it('hidden phones and a hidden email never reach the page data', async () => {
    const m = await person();
    await complete(m);
    await saveSection(db, m.actor, m.memberId, 'quick_actions', {
      phones: [
        { number: '9824011111', public: true },
        { number: '9824022222', public: false },
      ],
      email: 'secret@pubco.in',
      emailPublic: false,
    });
    const data = await pageData(db, m.memberId, 'draft');
    const json = JSON.stringify(data);
    expect(json).toContain('+919824011111');
    expect(json).not.toContain('9824022222');
    expect(json).not.toContain('secret@pubco.in');
    expect(json).not.toMatch(/registered_?on|expires_?on/i);
  });
});

describe('structured data and search snippet (6B, FR-SEO-002/005/009)', () => {
  it('published page JSON-LD: business + person + breadcrumbs; no private fields; own wording used', async () => {
    const m = await person();
    await complete(m);
    await saveSection(db, m.actor, m.memberId, 'quick_actions', {
      phones: [
        { number: '9824033333', public: true },
        { number: '9824044444', public: false },
      ],
      email: 'hidden@pubco.in',
      emailPublic: false,
    });
    await db
      .update(members)
      .set({ expiresOn: '2027-04-30', registeredOn: '2023-05-01' })
      .where(eq(members.id, m.memberId));
    await saveSection(db, m.actor, m.memberId, 'seo', { seoTitle: 'Calm homes in Vadodara', summary: '' });
    await publish(db, m.actor, m.memberId);
    const d = must(await pageData(db, m.memberId, 'published'));
    expect(d.seo.title).toBe('Calm homes in Vadodara');
    expect(d.seo.description.length).toBeLessThanOrEqual(160);
    expect(d.seo.summary).toContain('Pub Co');

    const { memberLd } = await import('../../src/server/public-page');
    const { memberJsonLd } = await import('../../src/server/seo/jsonld');
    const json = JSON.stringify(memberJsonLd(memberLd(d)));
    expect(json).toContain('"telephone":"+919824033333"');
    expect(json).toContain('"streetAddress":"12 Alkapuri"');
    expect(json).toContain('BreadcrumbList');
    for (const secret of [
      '9824044444',
      'hidden@pubco.in',
      '2027-04-30',
      '2023-05-01',
      'expires',
      'registered',
    ])
      expect(json).not.toContain(secret);
  });
});
