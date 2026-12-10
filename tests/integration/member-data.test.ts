/** 7A acceptance: consent (NFR-COMP-001), export / deletion request / anonymise (NFR-COMP-002). */
import { randomUUID } from 'node:crypto';
import { and, eq, like } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import { createDb } from '../../src/db';
import { auditLogs, members, profiles, sessions, userNotifications, users } from '../../src/db/schema';
import { seedBase } from '../../src/db/seed';
import { getActor, type Actor } from '../../src/server/auth/actor';
import { ForbiddenError } from '../../src/server/rbac/require';
import { acceptInvite, createInvite } from '../../src/server/services/invites';
import {
  anonymiseMember,
  exportMemberData,
  MemberDataError,
  requestDeletion,
} from '../../src/server/services/member-data';
import { insertMember } from '../../src/server/services/members';

const db = createDb(inject('dbUrl'));
let chapterId = 0;
let admin: Actor;

async function person(name: string) {
  const { userId, memberId } = await insertMember(db, {
    chapterId,
    name,
    email: `md-${randomUUID()}@test.local`,
    businessName: `${name} Co`,
  });
  const { token } = await createInvite(db, { userId });
  await acceptInvite(db, token, 'mango river cycle tea');
  return { userId, memberId, actor: (await getActor(db, userId)) as Actor };
}

const auditOf = (action: string, target: number) =>
  db
    .select()
    .from(auditLogs)
    .where(
      and(
        eq(auditLogs.chapterId, chapterId),
        eq(auditLogs.action, action),
        eq(auditLogs.targetId, String(target)),
      ),
    );

beforeAll(async () => {
  ({ chapterId } = await seedBase(db, {
    chapterDomain: `md-${randomUUID().slice(0, 6)}.lvbpluto.local`,
    superAdminEmail: `owner-md-${randomUUID().slice(0, 4)}@test.local`,
  }));
  const [sa] = await db
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.chapterId, chapterId), like(users.email, 'owner-md-%')));
  await db
    .update(users)
    .set({ twoFactorEnabled: true, status: 'active' })
    .where(eq(users.id, sa?.id ?? ''));
  admin = (await getActor(db, sa?.id ?? '')) as Actor;
});

afterAll(async () => {
  await db.$client.end();
});

describe('consent', () => {
  it('accepting an invite records consent; a member without it must give it', async () => {
    const a = await person('Consent Yes');
    expect(a.actor.consentRequired).toBe(false);
    await db.update(users).set({ consentAt: null }).where(eq(users.id, a.userId));
    expect((await getActor(db, a.userId))?.consentRequired).toBe(true);
  });
});

describe('export', () => {
  it('own data, or the Super Admin; never another member; audited', async () => {
    const a = await person('Export Asha');
    const b = await person('Export Bina');
    const data = await exportMemberData(db, a.actor, a.memberId);
    expect(data.account?.email).toContain('@test.local');
    expect(data.member?.id).toBe(a.memberId);
    await expect(exportMemberData(db, b.actor, a.memberId)).rejects.toBeInstanceOf(ForbiddenError);
    await expect(exportMemberData(db, null, a.memberId)).rejects.toBeInstanceOf(ForbiddenError);
    expect((await exportMemberData(db, admin, a.memberId)).member?.id).toBe(a.memberId);
    expect(await auditOf('member.data_exported', a.memberId)).toHaveLength(2);
  });
});

describe('deletion', () => {
  it('a request notifies the Super Admin', async () => {
    const a = await person('Delete Request');
    await requestDeletion(db, a.actor);
    const notes = await db.select().from(userNotifications).where(eq(userNotifications.userId, admin.userId));
    expect(notes.some((n) => n.link === `/lt/members/${a.memberId}`)).toBe(true);
    expect(await auditOf('member.deletion_requested', a.memberId)).toHaveLength(1);
  });

  it('only the Super Admin anonymises, with the name typed; personal data goes, the row stays', async () => {
    const a = await person('Erase Chetan');
    await db.insert(sessions).values({
      id: randomUUID(),
      token: randomUUID(),
      userId: a.userId,
      expiresAt: new Date(Date.now() + 3_600_000),
    });
    await expect(anonymiseMember(db, a.actor, a.memberId, 'Erase Chetan')).rejects.toBeInstanceOf(
      ForbiddenError,
    );
    await expect(anonymiseMember(db, admin, a.memberId, 'Someone Else')).rejects.toBeInstanceOf(
      MemberDataError,
    );

    await anonymiseMember(db, admin, a.memberId, ' erase chetan ');
    const [u] = await db.select().from(users).where(eq(users.id, a.userId));
    expect(u?.name).toBe(`Deleted member ${a.memberId}`);
    expect(u?.email).toBe(`deleted-${a.memberId}@deleted.invalid`);
    expect(u?.mobile).toBeNull();
    const [m] = await db.select().from(members).where(eq(members.id, a.memberId));
    expect(m?.slug).toBeNull();
    expect(m?.status).toBe('deactivated');
    expect(await db.select().from(profiles).where(eq(profiles.memberId, a.memberId))).toHaveLength(0);
    expect(await db.select().from(sessions).where(eq(sessions.userId, a.userId))).toHaveLength(0);
    expect(await getActor(db, a.userId)).toBeNull();
    expect(await auditOf('member.anonymised', a.memberId)).toHaveLength(1);
  });
});
