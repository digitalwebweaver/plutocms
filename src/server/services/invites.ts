import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { and, eq, isNull, inArray } from 'drizzle-orm';
import type { Db } from '@/db';
import { accounts, invites, users } from '@/db/schema';
import { getEnv } from '@/lib/env';
import { sendAuthEmail } from '@/server/email/auth-emails';
import { hashPassword } from '@/server/auth/password';

/** Invite links (FR-AUTH-003/004): single use, 7 days, stored hashed, a new invite replaces the old. */
export const INVITE_DAYS = 7;

const sha256 = (token: string) => createHash('sha256').update(token).digest('hex');

export async function createInvite(
  db: Db,
  { userId, invitedBy, now = new Date() }: { userId: string; invitedBy?: string; now?: Date },
) {
  const token = randomBytes(32).toString('base64url');
  const expiresAt = new Date(now.getTime() + INVITE_DAYS * 86_400_000);
  await db.transaction(async (tx) => {
    // "Same email invited twice → second invite replaces the first" (requirements/01 edge cases)
    // Delete by primary key: a DELETE … WHERE user_id that matches nothing takes a gap lock on the index,
    // and two invites at once (bulk import, parallel admins) then deadlock on the INSERT.
    const old = await tx
      .select({ id: invites.id })
      .from(invites)
      .where(and(eq(invites.userId, userId), isNull(invites.acceptedAt)));
    if (old.length)
      await tx.delete(invites).where(
        inArray(
          invites.id,
          old.map((o) => o.id),
        ),
      );
    await tx
      .insert(invites)
      .values({ userId, tokenHash: sha256(token), expiresAt, invitedBy: invitedBy ?? null });
  });
  return { token, expiresAt, url: `${getEnv().BETTER_AUTH_URL}/invite/${token}` };
}

/** Create an invite and email it. Returns the link (handy in local dev, where email goes to Mailpit). */
export async function sendInvite(db: Db, { userId, invitedBy }: { userId: string; invitedBy?: string }) {
  const [user] = await db
    .select({ name: users.name, email: users.email })
    .from(users)
    .where(eq(users.id, userId));
  if (!user) throw new Error('User not found');
  const [inviter] = invitedBy
    ? await db.select({ name: users.name }).from(users).where(eq(users.id, invitedBy))
    : [];
  const invite = await createInvite(db, { userId, invitedBy });
  await sendAuthEmail('invite', user.email, {
    name: user.name,
    invitedBy: inviter?.name ?? 'The LVB Pluto leadership team',
    link: invite.url,
  });
  return invite;
}

export type InviteState = 'valid' | 'invalid' | 'used' | 'expired';

export async function checkInvite(db: Db, token: string, now = new Date()) {
  const [row] = await db
    .select({
      invite: invites,
      user: { id: users.id, name: users.name, email: users.email, status: users.status },
    })
    .from(invites)
    .innerJoin(users, eq(users.id, invites.userId))
    .where(eq(invites.tokenHash, sha256(token)));
  if (!row) return { state: 'invalid' as const };
  if (row.invite.acceptedAt || row.user.status !== 'invited') return { state: 'used' as const };
  if (row.invite.expiresAt.getTime() <= now.getTime()) return { state: 'expired' as const };
  return { state: 'valid' as const, invite: row.invite, user: row.user };
}

/**
 * Accept an invite: set the password, activate the account (FR-AUTH-004). Single use even under a race:
 * the invite is claimed with a conditional update before anything else changes.
 */
export async function acceptInvite(db: Db, token: string, password: string, now = new Date()) {
  const check = await checkInvite(db, token, now);
  if (check.state !== 'valid') return { ok: false as const, state: check.state };
  const { invite, user } = check;
  const passwordHash = await hashPassword(password);

  const claimed = await db.transaction(async (tx) => {
    const [res] = await tx
      .update(invites)
      .set({ acceptedAt: now })
      .where(and(eq(invites.id, invite.id), isNull(invites.acceptedAt)));
    if (res.affectedRows !== 1) return false;
    // By primary key, as in createInvite: a no-match DELETE on user_id gap-locks and parallel accepts deadlock.
    const old = await tx
      .select({ id: accounts.id })
      .from(accounts)
      .where(and(eq(accounts.userId, user.id), eq(accounts.providerId, 'credential')));
    if (old.length)
      await tx.delete(accounts).where(
        inArray(
          accounts.id,
          old.map((o) => o.id),
        ),
      );
    await tx.insert(accounts).values({
      id: randomUUID(),
      userId: user.id,
      accountId: user.id,
      providerId: 'credential',
      password: passwordHash,
    });
    // The link was delivered to this address, so the email is verified.
    // The invite form requires agreeing to the privacy notice (NFR-COMP-001).
    await tx
      .update(users)
      .set({ status: 'active', emailVerified: true, consentAt: now })
      .where(eq(users.id, user.id));
    return true;
  });
  if (!claimed) return { ok: false as const, state: 'used' as const };
  return { ok: true as const, user };
}
