/** 2A acceptance: members service and categories (FR-MEM-001…011). */
import { randomUUID } from 'node:crypto';
import { and, eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import { createDb } from '../../src/db';
import {
  auditLogs,
  categories,
  ltTerms,
  members,
  profiles,
  sessions,
  users,
  type LtRole,
} from '../../src/db/schema';
import { seedBase } from '../../src/db/seed';
import { addDays, todayIn } from '../../src/lib/format';
import { getAuth } from '../../src/server/auth';
import { getActor, type Actor } from '../../src/server/auth/actor';
import { ForbiddenError } from '../../src/server/rbac/require';
import {
  createCategory,
  listCategories,
  mergeCategories,
  renameCategory,
} from '../../src/server/services/categories';
import { acceptInvite, createInvite } from '../../src/server/services/invites';
import {
  createMember,
  getMember,
  insertMember,
  listMembers,
  MemberError,
  memberActivity,
  sendMemberInvite,
  setMemberStatus,
  updateMember,
} from '../../src/server/services/members';

const db = createDb(inject('dbUrl'));
const PASSWORD = 'mango river cycle tea';
let chapterId = 0;

beforeAll(async () => {
  ({ chapterId } = await seedBase(db, {
    chapterDomain: 'members.lvbpluto.local',
    superAdminEmail: 'owner-members@test.local',
  }));
});
afterAll(() => db.$client.end());

/** An active account with a password, optionally an LT role (2FA marked on so it isn't forced to enrol). */
async function person(role?: LtRole) {
  const email = `m-${randomUUID()}@test.local`;
  const { userId, memberId } = await insertMember(db, {
    chapterId,
    name: 'Person',
    email,
    businessName: 'P Co',
  });
  const { token } = await createInvite(db, { userId });
  await acceptInvite(db, token, PASSWORD);
  if (role) {
    await db
      .insert(ltTerms)
      .values({ chapterId, userId, role, startsOn: addDays(todayIn(), -1), endsOn: addDays(todayIn(), 30) });
    await db.update(users).set({ twoFactorEnabled: true }).where(eq(users.id, userId));
  }
  return { email, userId, memberId, actor: (await getActor(db, userId)) as Actor };
}

const newInput = (over: Record<string, unknown> = {}) => ({
  name: 'Riya Shah',
  businessName: 'Shah Interiors',
  email: `riya-${randomUUID()}@test.local`,
  mobile: '',
  city: 'Vadodara',
  registeredOn: todayIn(),
  ...over,
});

describe('createMember (FR-MEM-001/002)', () => {
  it('Secretary creates user (invited) + member + draft profile, audited', async () => {
    const sec = await person('secretary');
    const input = newInput({
      mobile: '98250 11111'.replace('11111', String(Math.floor(10000 + Math.random() * 89999))),
    });
    const { userId, memberId } = await createMember(db, sec.actor, input);
    const [u] = await db.select().from(users).where(eq(users.id, userId));
    expect(u?.status).toBe('invited');
    expect(u?.mobile).toMatch(/^\+9198250\d{5}$/);
    const [m] = await db.select().from(members).where(eq(members.id, memberId));
    expect(m?.businessName).toBe('Shah Interiors');
    const p = await db.select().from(profiles).where(eq(profiles.memberId, memberId));
    expect(p.map((x) => x.state)).toEqual(['draft']);
    const [a] = await db
      .select()
      .from(auditLogs)
      .where(and(eq(auditLogs.action, 'member.created'), eq(auditLogs.targetId, String(memberId))));
    expect(a?.actorUserId).toBe(sec.userId);
  });

  it('duplicate email → field error "already a member"', async () => {
    const sec = await person('secretary');
    const input = newInput();
    await createMember(db, sec.actor, input);
    await expect(createMember(db, sec.actor, { ...input, name: 'Someone Else' })).rejects.toMatchObject({
      field: 'email',
      message: 'This email is already a member.',
    });
  });

  it('validates input', async () => {
    const sec = await person('secretary');
    await expect(createMember(db, sec.actor, newInput({ email: 'not-an-email' }))).rejects.toThrow();
    await expect(
      createMember(db, sec.actor, newInput({ registeredOn: addDays(todayIn(), 5) })),
    ).rejects.toThrow(/future/);
    await expect(createMember(db, sec.actor, newInput({ mobile: '12345' }))).rejects.toThrow(/valid mobile/);
  });

  it('a member calling create → Forbidden (403)', async () => {
    const plain = await person();
    await expect(createMember(db, plain.actor, newInput())).rejects.toBeInstanceOf(ForbiddenError);
    await expect(createMember(db, null, newInput())).rejects.toBeInstanceOf(ForbiddenError);
  });
});

describe('listMembers (FR-MEM-004)', () => {
  it('searches name, business, category and email; filters by status', async () => {
    const sec = await person('secretary');
    const tag = randomUUID().slice(0, 8);
    await createMember(db, sec.actor, newInput({ name: `Kiran Shah ${tag}`, businessName: 'Bright Lights' }));
    await createMember(
      db,
      sec.actor,
      newInput({ name: `Neel Mehta ${tag}`, businessName: 'Shahi Caterers' }),
    );
    await createMember(db, sec.actor, newInput({ name: `Ava Rao ${tag}`, businessName: 'Rao Builders' }));
    const hits = await listMembers(db, chapterId, { q: 'shah' });
    const ours = hits.filter((h) => h.name.includes(tag)).map((h) => h.name.replace(` ${tag}`, ''));
    expect(ours.sort()).toEqual(['Kiran Shah', 'Neel Mehta']);
    expect((await listMembers(db, chapterId, { q: `%` })).length).toBe(0); // wildcards are literal
    const invited = await listMembers(db, chapterId, { status: 'invited', q: tag });
    expect(invited).toHaveLength(3);
  });
});

describe('setMemberStatus (FR-MEM-005/006/007)', () => {
  it('suspend → sessions revoked and audit row member.status.suspended', async () => {
    const vp = await person('vice_president');
    const m = await person();
    await getAuth().api.signInEmail({ body: { email: m.email, password: PASSWORD }, headers: new Headers() });
    expect((await db.select().from(sessions).where(eq(sessions.userId, m.userId))).length).toBeGreaterThan(0);

    await setMemberStatus(db, vp.actor, m.memberId, 'suspended', 'unpaid');
    expect(await db.select().from(sessions).where(eq(sessions.userId, m.userId))).toHaveLength(0);
    const [row] = await db
      .select()
      .from(auditLogs)
      .where(
        and(eq(auditLogs.action, 'member.status.suspended'), eq(auditLogs.targetId, String(m.memberId))),
      );
    expect(row?.after).toEqual({ status: 'suspended', reason: 'unpaid' });
    expect((await getMember(db, chapterId, m.memberId))?.accountStatus).toBe('suspended');
  });

  it('reactivating restores login (FR-MEM-007); on hold keeps the account active', async () => {
    const vp = await person('vice_president');
    const m = await person();
    await setMemberStatus(db, vp.actor, m.memberId, 'deactivated');
    await setMemberStatus(db, vp.actor, m.memberId, 'active');
    expect((await getMember(db, chapterId, m.memberId))?.accountStatus).toBe('active');
    expect(
      (
        await getAuth().api.signInEmail({
          body: { email: m.email, password: PASSWORD },
          headers: new Headers(),
        })
      ).token,
    ).toBeTruthy();

    await setMemberStatus(db, vp.actor, m.memberId, 'on_hold');
    const held = await getMember(db, chapterId, m.memberId);
    expect(held?.status).toBe('on_hold');
    expect(held?.accountStatus).toBe('active');
  });

  it('a member who never set a password goes back to "invited" on reactivation', async () => {
    const vp = await person('vice_president');
    const { memberId } = await createMember(db, vp.actor, newInput());
    await setMemberStatus(db, vp.actor, memberId, 'suspended');
    await setMemberStatus(db, vp.actor, memberId, 'active');
    expect((await getMember(db, chapterId, memberId))?.accountStatus).toBe('invited');
  });

  it('nobody changes their own membership status', async () => {
    const vp = await person('vice_president');
    await expect(setMemberStatus(db, vp.actor, vp.memberId, 'on_hold')).rejects.toThrow(MemberError);
  });
});

describe('edit, invite, activity', () => {
  it('updates details; email only editable while invited', async () => {
    const sec = await person('secretary');
    const active = await person();
    const base = {
      name: 'Person',
      businessName: 'Renamed Co',
      email: active.email,
      mobile: '',
      city: 'Surat',
      registeredOn: '',
    };
    await updateMember(db, sec.actor, active.memberId, base);
    expect((await getMember(db, chapterId, active.memberId))?.businessName).toBe('Renamed Co');
    await expect(
      updateMember(db, sec.actor, active.memberId, { ...base, email: 'new@test.local' }),
    ).rejects.toMatchObject({ field: 'email' });
  });

  it('a new email for an invited member clears the “not reachable” flag', async () => {
    const sec = await person('secretary');
    const input = newInput();
    const { memberId, userId } = await createMember(db, sec.actor, input);
    await db.update(users).set({ emailBouncedAt: new Date() }).where(eq(users.id, userId));
    await updateMember(db, sec.actor, memberId, { ...input, email: `fixed-${randomUUID()}@test.local` });
    expect((await getMember(db, chapterId, memberId))?.emailBouncedAt).toBeNull();
  });

  it('invites only pending members and shows up in activity', async () => {
    const sec = await person('secretary');
    const { memberId, userId } = await createMember(db, sec.actor, newInput());
    const invite = await sendMemberInvite(db, sec.actor, memberId);
    expect(invite.url).toContain('/invite/');
    const done = await person();
    await expect(sendMemberInvite(db, sec.actor, done.memberId)).rejects.toThrow(/already set up/);
    const activity = await memberActivity(db, chapterId, memberId, userId);
    expect(activity.map((a) => a.action)).toEqual(
      expect.arrayContaining(['member.created', 'member.invite_sent']),
    );
  });
});

describe('categories (FR-MEM-010)', () => {
  it('create, rename (slug follows), merge moves members and removes the old category', async () => {
    const pres = await person('president');
    const tag = randomUUID().slice(0, 6);
    const a = await createCategory(db, pres.actor, {
      name: `Interior Design ${tag}`,
      schemaType: 'HomeAndConstructionBusiness',
    });
    const b = await createCategory(db, pres.actor, { name: `Interiors ${tag}` });
    await expect(createCategory(db, pres.actor, { name: `interior design ${tag}` })).rejects.toThrow(
      /already exists/,
    );
    await renameCategory(db, pres.actor, a.id, {
      name: `Interior Designers ${tag}`,
      schemaType: 'HomeAndConstructionBusiness',
    });
    const [renamed] = await db.select().from(categories).where(eq(categories.id, a.id));
    expect(renamed?.slug).toBe(`interior-designers-${tag}`);

    const { memberId } = await createMember(db, pres.actor, newInput({ categoryId: b.id }));
    const { moved } = await mergeCategories(db, pres.actor, b.id, a.id);
    expect(moved).toBe(1);
    expect((await getMember(db, chapterId, memberId))?.categoryId).toBe(a.id);
    const list = await listCategories(db, chapterId);
    expect(list.find((c) => c.id === b.id)).toBeUndefined();
    expect(list.find((c) => c.id === a.id)?.members).toBe(1);
  });

  it('members can’t manage categories', async () => {
    const plain = await person();
    await expect(createCategory(db, plain.actor, { name: 'Nope' })).rejects.toBeInstanceOf(ForbiddenError);
  });
});

describe('invites under concurrency', () => {
  it('10 invites created and accepted at once: no deadlock', async () => {
    const ids: string[] = [];
    for (let i = 0; i < 10; i++)
      ids.push(
        (
          await insertMember(db, {
            chapterId,
            name: 'Parallel',
            email: `par-${randomUUID()}@test.local`,
            businessName: 'Par Co',
          })
        ).userId,
      );
    const results = await Promise.all(ids.map((userId) => createInvite(db, { userId })));
    expect(results).toHaveLength(10);
    // …and all 10 accept at once.
    const accepted = await Promise.all(results.map((r) => acceptInvite(db, r.token, PASSWORD)));
    expect(accepted.every((a) => a.ok)).toBe(true);
  });
});
