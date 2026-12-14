import 'server-only';
import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { nextCookies } from 'better-auth/next-js';
import { emailOTP, twoFactor } from 'better-auth/plugins';
import { eq } from 'drizzle-orm';
import { getDb } from '@/db';
import { accounts, sessions, twoFactors, users, verifications } from '@/db/schema';
import { getEnv } from '@/lib/env';
import { formatDateTime } from '@/lib/format';
import { clientIp } from '@/lib/rate-limit';
import { audit, loginCount, loginsFromDevice } from '@/server/services/audit';
import { getSetting } from '@/server/settings';
import { sendAuthEmail } from '@/server/email/auth-emails';
import { describeDevice, deviceHash } from './device';
import { startIdleClock } from './idle';
import { hashPassword, verifyPassword } from './password';

const DAY = 60 * 60 * 24;

const MINUTE = 60;

function createAuth() {
  const env = getEnv();
  const db = getDb();

  /** Emails go only to active accounts (FR-AUTH-014, FR-NOTIF-006); callers never learn the difference. */
  const activeUser = async (email: string) => {
    const [u] = await db
      .select({ name: users.name, status: users.status, twoFactorEnabled: users.twoFactorEnabled })
      .from(users)
      .where(eq(users.email, email.toLowerCase()));
    return u?.status === 'active' ? u : null;
  };
  const extraOrigins = (env.TRUSTED_ORIGINS ?? '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  return betterAuth({
    baseURL: env.BETTER_AUTH_URL,
    secret: env.BETTER_AUTH_SECRET,
    database: drizzleAdapter(db, {
      provider: 'mysql',
      schema: {
        user: users,
        session: sessions,
        account: accounts,
        verification: verifications,
        twoFactor: twoFactors,
      },
    }),
    trustedOrigins: [env.BETTER_AUTH_URL, ...extraOrigins],
    // Our own required user column, declared so Better Auth's schema check knows it. input: false →
    // it can never come from a request; users are created by our invite service, not by sign-up.
    user: {
      additionalFields: { chapterId: { type: 'number', required: true, input: false } },
      // Change login email (FR-AUTH-016): the link goes to the new address; nothing changes until it's opened.
      changeEmail: { enabled: true },
    },
    emailVerification: {
      expiresIn: 60 * MINUTE,
      sendVerificationEmail: async ({ user, url }) => {
        const [u] = await db.select({ name: users.name }).from(users).where(eq(users.id, user.id));
        await sendAuthEmail('change_email', user.email, { name: u?.name ?? user.name, link: url });
      },
    },
    emailAndPassword: {
      enabled: true,
      // Accounts are created by invitation only (FR-AUTH-003); self-registration is a later setting.
      disableSignUp: true,
      minPasswordLength: 10,
      maxPasswordLength: 256,
      autoSignIn: false,
      password: { hash: hashPassword, verify: ({ hash, password }) => verifyPassword(hash, password) },
      // Reset link: single use, 30 minutes, and every other session is revoked (FR-AUTH-006).
      resetPasswordTokenExpiresIn: 30 * MINUTE,
      revokeSessionsOnPasswordReset: true,
      onPasswordReset: async ({ user }) => {
        const [u] = await db.select({ chapterId: users.chapterId }).from(users).where(eq(users.id, user.id));
        if (u)
          await audit(db, {
            chapterId: u.chapterId,
            actorUserId: user.id,
            action: 'auth.password_reset',
            targetType: 'user',
            targetId: user.id,
          });
      },
      sendResetPassword: async ({ user, token }) => {
        const u = await activeUser(user.email);
        if (!u) return;
        await sendAuthEmail('password_reset', user.email, {
          name: u.name,
          link: `${env.BETTER_AUTH_URL}/reset-password/${token}`,
        });
      },
    },
    // DB sessions, revocable (FR-AUTH-009). 30 days rolling for members.
    // ponytail: one lifetime for everyone; the 30-minute admin/LT idle timeout comes with 1E.
    session: { expiresIn: 30 * DAY, updateAge: DAY },
    advanced: {
      cookiePrefix: 'cms',
      // Secure + __Secure- prefix whenever the site runs on HTTPS (always in production).
      useSecureCookies: env.BETTER_AUTH_URL.startsWith('https://'),
      defaultCookieAttributes: { httpOnly: true, sameSite: 'lax' },
      database: { generateId: 'uuid' },
    },
    databaseHooks: {
      session: {
        create: {
          // Single choke point: whatever the sign-in method, only active users get a session (FR-AUTH-014).
          before: async (session, ctx) => {
            const [user] = await db
              .select({ status: users.status, twoFactorEnabled: users.twoFactorEnabled })
              .from(users)
              .where(eq(users.id, session.userId));
            if (user?.status !== 'active') return false;
            // An emailed code is one factor: accounts with 2FA log in with password + second factor only.
            if (user.twoFactorEnabled && ctx?.path === '/sign-in/email-otp') return false;
            // Store the client IP as our reverse proxy sees it (last X-Forwarded-For hop), for the sessions list.
            const h = ctx?.headers ?? ctx?.request?.headers;
            return h ? { data: { ...session, ipAddress: clientIp(h) } } : true;
          },
          // Every completed login: audit row (FR-AUTH-015), new-device email (FR-AUTH-011), idle clock (FR-AUTH-009).
          after: async (session, ctx) => {
            const [user] = await db
              .select({
                chapterId: users.chapterId,
                name: users.name,
                email: users.email,
                twoFactorEnabled: users.twoFactorEnabled,
              })
              .from(users)
              .where(eq(users.id, session.userId));
            if (!user) return;
            // The password step of a 2FA login makes a session that the 2FA plugin deletes at once: not a login yet.
            if (user.twoFactorEnabled && ctx?.path === '/sign-in/email') return;
            const h = ctx?.headers ?? ctx?.request?.headers ?? new Headers();
            const ip = clientIp(h);
            const ua = h.get('user-agent');
            const device = deviceHash(ua, ip);
            const [seenBefore, known] = await Promise.all([
              loginCount(db, session.userId),
              loginsFromDevice(db, session.userId, device),
            ]);
            await audit(db, {
              chapterId: user.chapterId,
              actorUserId: session.userId,
              action: 'auth.login',
              targetType: 'device',
              targetId: device,
              after: { method: ctx?.path ?? 'unknown', device: describeDevice(ua) },
              ip,
              userAgent: ua,
            });
            if (seenBefore > 0 && known === 0) {
              await sendAuthEmail('new_device', user.email, {
                name: user.name,
                device: describeDevice(ua),
                time: `${formatDateTime(new Date())} IST`,
                link: `${env.BETTER_AUTH_URL}/forgot-password`,
              }).catch(() => undefined); // never block a login on email
            }
            const minutes = await getSetting(db, user.chapterId, 'security', 'sessionIdleMinutesAdmin');
            await startIdleClock(session.token, minutes).catch(() => undefined);
          },
        },
      },
    },
    plugins: [
      // Two-factor login (FR-AUTH-007): authenticator app (TOTP), 10 recovery codes, emailed code as backup.
      twoFactor({
        issuer: 'LVB Pluto',
        backupCodeOptions: { amount: 10, length: 10 },
        otpOptions: {
          period: 10, // minutes
          sendOTP: async ({ user, otp }) => {
            await sendAuthEmail('otp', user.email, { code: otp });
          },
        },
      }),
      // Login with an emailed code (FR-AUTH-002, restored D100). Only active or invited accounts without 2FA
      // get a code; the login actions in src/server/actions/auth.ts add the rate limits and invite activation.
      emailOTP({
        otpLength: 6,
        expiresIn: 10 * MINUTE,
        allowedAttempts: 5,
        disableSignUp: true,
        storeOTP: 'hashed',
        sendVerificationOTP: async ({ email, otp, type }) => {
          if (type !== 'sign-in') return;
          const [u] = await db
            .select({ status: users.status, twoFactorEnabled: users.twoFactorEnabled })
            .from(users)
            .where(eq(users.email, email.toLowerCase()));
          if (!u || u.twoFactorEnabled || (u.status !== 'active' && u.status !== 'invited')) return;
          await sendAuthEmail('otp', email, { code: otp });
        },
      }),
      nextCookies(), // must stay last: sets cookies from Server Actions
    ],
  });
}

type Auth = ReturnType<typeof createAuth>;
const globalForAuth = globalThis as unknown as { auth?: Auth };

export function getAuth(): Auth {
  globalForAuth.auth ??= createAuth();
  return globalForAuth.auth;
}
