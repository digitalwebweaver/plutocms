/** 4A acceptance: enquiry form (FR-NOTIF-001) and inbox (FR-APP-014). */
import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import { createDb } from '../../src/db';
import { enquiries, members } from '../../src/db/schema';
import { seedBase } from '../../src/db/seed';
import { getActor, type Actor } from '../../src/server/auth/actor';
import { ForbiddenError } from '../../src/server/rbac/require';
import {
  getEnquiry,
  listEnquiries,
  newEnquiryCount,
  setLeadStatus,
  submitEnquiry,
} from '../../src/server/services/enquiries';
import { acceptInvite, createInvite } from '../../src/server/services/invites';
import { insertMember } from '../../src/server/services/members';

const db = createDb(inject('dbUrl'));
let chapterId = 0;
const ip = () => `198.51.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}`;
const form = (memberId: number, over: Record<string, unknown> = {}) => ({
  memberId,
  name: 'Rakesh Mehta',
  phone: `98${String(Math.floor(Math.random() * 1e8)).padStart(8, '0')}`,
  message: 'Please call me about a new office fit-out.',
  startedAt: Date.now() - 10_000,
  ...over,
});

async function person(published = true) {
  const { userId, memberId } = await insertMember(db, {
    chapterId,
    name: `Enq ${randomUUID().slice(0, 4)}`,
    email: `enq-${randomUUID()}@test.local`,
    businessName: 'Enq Co',
  });
  const { token } = await createInvite(db, { userId });
  await acceptInvite(db, token, 'mango river cycle tea');
  if (published) await db.update(members).set({ publishedAt: new Date() }).where(eq(members.id, memberId));
  return { memberId, actor: (await getActor(db, userId)) as Actor };
}

beforeAll(async () => {
  ({ chapterId } = await seedBase(db, {
    chapterDomain: 'enquiry.lvbpluto.local',
    superAdminEmail: 'owner-enquiry@test.local',
  }));
});
afterAll(() => db.$client.end());

describe('submitEnquiry (FR-NOTIF-001)', () => {
  it('valid → saved for the member, IP only as a hash', async () => {
    const m = await person();
    const addr = ip();
    const res = await submitEnquiry(
      db,
      form(m.memberId, { service: 'Office design', email: 'Rakesh@Mehta.in' }),
      {
        ip: addr,
        chapterId,
        sourceUrl: 'https://lvbpluto.com/enq-co',
      },
    );
    expect(res.status).toBe('created');
    const [row] = await db.select().from(enquiries).where(eq(enquiries.memberId, m.memberId));
    expect(row).toMatchObject({
      kind: 'member',
      status: 'new',
      service: 'Office design',
      email: 'rakesh@mehta.in',
    });
    expect(row?.phone).toMatch(/^\+9198\d{8}$/);
    expect(row?.ipHash).toMatch(/^[0-9a-f]{64}$/);
    expect(JSON.stringify(row)).not.toContain(addr);
  });

  it('6th submission from one network within an hour → limited', async () => {
    const m = await person();
    const addr = ip();
    for (let i = 0; i < 5; i++)
      expect((await submitEnquiry(db, form(m.memberId), { ip: addr, chapterId })).status).toBe('created');
    expect((await submitEnquiry(db, form(m.memberId), { ip: addr, chapterId })).status).toBe('limited');
  });

  it('same phone to the same member within 10 minutes → saved once', async () => {
    const m = await person();
    const f = form(m.memberId);
    expect((await submitEnquiry(db, f, { ip: ip(), chapterId })).status).toBe('created');
    expect((await submitEnquiry(db, f, { ip: ip(), chapterId })).status).toBe('duplicate');
    expect(await db.select().from(enquiries).where(eq(enquiries.memberId, m.memberId))).toHaveLength(1);
  });

  it('honeypot filled or sent too fast → dropped, no row', async () => {
    const m = await person();
    expect(
      (await submitEnquiry(db, form(m.memberId, { website: 'http://spam' }), { ip: ip(), chapterId })).status,
    ).toBe('dropped');
    expect(
      (await submitEnquiry(db, form(m.memberId, { startedAt: Date.now() }), { ip: ip(), chapterId })).status,
    ).toBe('dropped');
    expect(await db.select().from(enquiries).where(eq(enquiries.memberId, m.memberId))).toHaveLength(0);
  });

  it('unpublished or suspended members take no enquiries; invalid fields are rejected', async () => {
    const draft = await person(false);
    expect((await submitEnquiry(db, form(draft.memberId), { ip: ip(), chapterId })).status).toBe(
      'unavailable',
    );
    const susp = await person();
    await db.update(members).set({ status: 'suspended' }).where(eq(members.id, susp.memberId));
    expect((await submitEnquiry(db, form(susp.memberId), { ip: ip(), chapterId })).status).toBe(
      'unavailable',
    );
    const m = await person();
    await expect(
      submitEnquiry(db, form(m.memberId, { phone: '12', message: '' }), { ip: ip(), chapterId }),
    ).rejects.toThrow();
  });
});

describe('inbox (FR-APP-014)', () => {
  it('the member sees and updates their enquiry; another member gets 403', async () => {
    const m = await person();
    const other = await person();
    const res = await submitEnquiry(db, form(m.memberId), { ip: ip(), chapterId });
    const id = res.status === 'created' ? res.id : 0;
    expect((await listEnquiries(db, m.actor, m.memberId, 'new')).map((e) => e.id)).toEqual([id]);
    expect(await newEnquiryCount(db, m.memberId)).toBe(1);
    expect((await getEnquiry(db, m.actor, id)).name).toBe('Rakesh Mehta');
    await expect(getEnquiry(db, other.actor, id)).rejects.toThrow(ForbiddenError);
    await expect(listEnquiries(db, other.actor, m.memberId)).rejects.toThrow(ForbiddenError);

    await setLeadStatus(db, m.actor, id, 'contacted');
    expect(await newEnquiryCount(db, m.memberId)).toBe(0);
    expect((await listEnquiries(db, m.actor, m.memberId, 'contacted')).map((e) => e.id)).toEqual([id]);
    await expect(setLeadStatus(db, m.actor, id, 'joined')).rejects.toThrow();
    await expect(setLeadStatus(db, other.actor, id, 'converted')).rejects.toThrow(ForbiddenError);
  });
});
