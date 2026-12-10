/** 2C acceptance: membership tracking (FR-MSHIP-001…007, 010). */
import { randomUUID } from 'node:crypto';
import { and, eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { inject } from 'vitest';
import { createDb } from '../../src/db';
import { auditLogs, ltTerms, members, membershipRenewals, users } from '../../src/db/schema';
import { seedBase } from '../../src/db/seed';
import { addDays, todayIn } from '../../src/lib/format';
import { getActor, type Actor } from '../../src/server/auth/actor';
import { ForbiddenError } from '../../src/server/rbac/require';
import { setSetting } from '../../src/server/settings';
import { acceptInvite, createInvite } from '../../src/server/services/invites';
import {
  getMembership,
  listMembership,
  MembershipError,
  renewalHistory,
  renewMembership,
  syncMembershipStatus,
} from '../../src/server/services/membership';
import { insertMember, setMemberStatus } from '../../src/server/services/members';

const db = createDb(inject('dbUrl'));
const today = todayIn();
let chapterId = 0;
let vp: Actor;
let admin: Actor;

async function person(opts: { lt?: boolean; expiresIn?: number | null } = {}) {
  const { userId, memberId } = await insertMember(db, {
    chapterId,
    name: `Person ${randomUUID().slice(0, 4)}`,
    email: `ms-${randomUUID()}@test.local`,
    businessName: 'P Co',
  });
  if (opts.expiresIn !== undefined && opts.expiresIn !== null)
    await db
      .update(members)
      .set({ expiresOn: addDays(today, opts.expiresIn) })
      .where(eq(members.id, memberId));
  const { token } = await createInvite(db, { userId });
  await acceptInvite(db, token, 'mango river cycle tea');
  if (opts.lt) {
    await db.insert(ltTerms).values({
      chapterId,
      userId,
      role: 'vice_president',
      startsOn: addDays(today, -1),
      endsOn: addDays(today, 30),
    });
    await db.update(users).set({ twoFactorEnabled: true }).where(eq(users.id, userId));
  }
  return { memberId, actor: (await getActor(db, userId)) as Actor };
}

beforeAll(async () => {
  ({ chapterId } = await seedBase(db, {
    chapterDomain: 'membership.lvbpluto.local',
    superAdminEmail: 'owner-membership@test.local',
  }));
  vp = (await person({ lt: true })).actor;
  const [sa] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, 'owner-membership@test.local'));
  await db
    .update(users)
    .set({ twoFactorEnabled: true, status: 'active' })
    .where(eq(users.id, sa?.id ?? ''));
  admin = (await getActor(db, sa?.id ?? '')) as Actor;
});
afterAll(() => db.$client.end());

describe('renewals (FR-MSHIP-007, 010)', () => {
  it('later date → history row with previous date and renewed_by, status recomputed, audited', async () => {
    const { memberId } = await person({ expiresIn: 10 });
    await syncMembershipStatus(db, chapterId, memberId);
    const next = addDays(today, 375);
    await renewMembership(db, vp, memberId, { expiresOn: next, note: 'Fee received' });

    const [r] = await db.select().from(membershipRenewals).where(eq(membershipRenewals.memberId, memberId));
    expect(r).toMatchObject({
      previousExpiresOn: addDays(today, 10),
      newExpiresOn: next,
      note: 'Fee received',
      renewedBy: vp.userId,
    });
    const [m] = await db.select().from(members).where(eq(members.id, memberId));
    expect(m).toMatchObject({ expiresOn: next, membershipStatus: 'active' });
    const [a] = await db
      .select()
      .from(auditLogs)
      .where(and(eq(auditLogs.action, 'membership.renewed'), eq(auditLogs.targetId, String(memberId))));
    expect(a?.before).toEqual({ expiresOn: addDays(today, 10) });
    expect((await renewalHistory(db, vp, memberId))[0]).toMatchObject({ renewedBy: vp.name });
  });

  it('earlier or same date → validation error, unless Super Admin', async () => {
    const { memberId } = await person({ expiresIn: 100 });
    await expect(renewMembership(db, vp, memberId, { expiresOn: addDays(today, 50) })).rejects.toThrow(
      MembershipError,
    );
    await expect(renewMembership(db, vp, memberId, { expiresOn: addDays(today, 100) })).rejects.toThrow(
      'The new expiry date must be after the current one.',
    );
    await renewMembership(db, admin, memberId, { expiresOn: addDays(today, 50) });
    const [m] = await db.select().from(members).where(eq(members.id, memberId));
    expect(m?.expiresOn).toBe(addDays(today, 50));
  });

  it('first expiry date can be set; members can’t renew', async () => {
    const { memberId, actor } = await person();
    await expect(renewMembership(db, actor, memberId, { expiresOn: addDays(today, 365) })).rejects.toThrow(
      ForbiddenError,
    );
    await renewMembership(db, vp, memberId, { expiresOn: addDays(today, 365) });
    const [r] = await db.select().from(membershipRenewals).where(eq(membershipRenewals.memberId, memberId));
    expect(r?.previousExpiresOn).toBeNull();
  });
});

describe('visibility (FR-MSHIP-006)', () => {
  it('member sees own dates; another member’s → 403; setting off hides them; LT always sees', async () => {
    const a = await person({ expiresIn: 20 });
    const b = await person({ expiresIn: 200 });
    expect(await getMembership(db, a.actor, a.memberId, today)).toMatchObject({
      expiresOn: addDays(today, 20),
      state: { daysLeft: 20, status: 'expiring_soon' },
    });
    await expect(getMembership(db, a.actor, b.memberId)).rejects.toThrow(ForbiddenError);

    await setSetting(db, admin, 'membership', 'membersSeeOwnDates', false);
    try {
      expect(await getMembership(db, a.actor, a.memberId)).toBeNull();
      expect(await getMembership(db, vp, a.memberId)).not.toBeNull();
    } finally {
      await setSetting(db, admin, 'membership', 'membersSeeOwnDates', true);
    }
  });
});

describe('LT list and daily recompute (FR-MSHIP-003, 005)', () => {
  it('filter=30 lists only members expiring within 30 days, soonest first; expired filter', async () => {
    const in25 = await person({ expiresIn: 25 });
    const in5 = await person({ expiresIn: 5 });
    const in45 = await person({ expiresIn: 45 });
    const past = await person({ expiresIn: -3 });

    const ids30 = (await listMembership(db, vp, '30')).map((r) => r.id);
    expect(ids30).toContain(in5.memberId);
    expect(ids30).toContain(in25.memberId);
    expect(ids30).not.toContain(in45.memberId);
    expect(ids30).not.toContain(past.memberId);
    const dates = (await listMembership(db, vp, '30')).map((r) => r.expiresOn ?? '');
    expect(dates).toEqual([...dates].sort());
    expect((await listMembership(db, vp, '60')).map((r) => r.id)).toContain(in45.memberId);
    expect((await listMembership(db, vp, 'expired')).map((r) => r.id)).toContain(past.memberId);
    await expect(listMembership(db, in5.actor, '30')).rejects.toThrow(ForbiddenError);
  });

  it('recompute stores expired / expiring_soon / on_hold', async () => {
    const past = await person({ expiresIn: -1 });
    const soon = await person({ expiresIn: 20 });
    const held = await person({ expiresIn: 200 });
    await setMemberStatus(db, vp, held.memberId, 'on_hold');
    await syncMembershipStatus(db, chapterId);
    const status = async (id: number) =>
      (await db.select().from(members).where(eq(members.id, id)))[0]?.membershipStatus;
    expect(await status(past.memberId)).toBe('expired');
    expect(await status(soon.memberId)).toBe('expiring_soon');
    expect(await status(held.memberId)).toBe('on_hold');
  });
});
