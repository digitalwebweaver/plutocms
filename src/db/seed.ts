/**
 * Seeds (plan/02 § Migrations, 0C). Both are idempotent: rows are matched on their natural unique keys
 * and existing rows are left untouched, so running twice creates no duplicates and never overwrites
 * values an admin has since edited.
 */
import { randomUUID } from 'node:crypto';
import { symmetricEncrypt } from 'better-auth/crypto';
import { and, eq, isNull, sql } from 'drizzle-orm';
import { addDays, todayIn } from '../lib/format';
import { hashPassword } from '../server/auth/password';
import { settingRows } from '../server/settings/defaults';
import type { Db } from './index';
import {
  twoFactors,
  accounts,
  categories,
  chapters,
  chapterTeams,
  ltTerms,
  members,
  profiles,
  settings,
  users,
  type LtRole,
} from './schema';

/** No-op ON DUPLICATE KEY UPDATE: keeps existing rows as they are. */
const keep = { set: { id: sql`id` } } as const;

const CATEGORIES = [
  { name: 'Healthcare', slug: 'healthcare', schemaType: 'MedicalBusiness' },
  { name: 'Design & Creative', slug: 'design-creative', schemaType: 'ProfessionalService' },
  { name: 'Technology', slug: 'technology', schemaType: 'ProfessionalService' },
  { name: 'Trade & Supply', slug: 'trade-supply', schemaType: 'LocalBusiness' },
  { name: 'Energy', slug: 'energy', schemaType: 'LocalBusiness' },
  { name: 'Finance', slug: 'finance', schemaType: 'FinancialService' },
];

/** FR-TEAM-001 default teams. */
const TEAMS = [
  'Leadership Team',
  'Visitor Host',
  'Social Media',
  'Chapter Growth',
  'Mentor',
  'Education',
  'Events',
  'Attendance and Roster',
];

export type SeedOptions = {
  chapterDomain: string;
  superAdminEmail: string;
  superAdminName?: string;
  /** Optional (SUPER_ADMIN_PASSWORD): sets a password and activates the account; otherwise it stays invited. */
  superAdminPassword?: string;
  /** BETTER_AUTH_SECRET: needed to store fixture 2FA secrets the way Better Auth does (encrypted). */
  authSecret?: string;
};

/** Enrol 2FA exactly as Better Auth stores it (secret and recovery codes encrypted), once. */
export async function ensureTwoFactor(
  db: Db,
  userId: string,
  tf: { secret: string; backupCodes: string[] },
  key: string,
) {
  const existing = await db
    .select({ id: twoFactors.id })
    .from(twoFactors)
    .where(eq(twoFactors.userId, userId));
  if (!existing.length) {
    await db.insert(twoFactors).values({
      id: randomUUID(),
      userId,
      secret: await symmetricEncrypt({ key, data: tf.secret }),
      backupCodes: await symmetricEncrypt({ key, data: JSON.stringify(tf.backupCodes) }),
      verified: true,
    });
  }
  await db.update(users).set({ twoFactorEnabled: true }).where(eq(users.id, userId));
}

/** Better Auth email/password credential for a user, created once (idempotent). */
async function ensureCredential(db: Db, userId: string, password: string) {
  const existing = await db
    .select({ id: accounts.id })
    .from(accounts)
    .where(and(eq(accounts.userId, userId), eq(accounts.providerId, 'credential')));
  if (existing.length) return;
  await db.insert(accounts).values({
    id: randomUUID(),
    userId,
    accountId: userId,
    providerId: 'credential',
    password: await hashPassword(password),
  });
}

/** Chapter, Super Admin, categories, default teams, default settings (email copy defaults live in code). */
export async function seedBase(db: Db, opts: SeedOptions) {
  await db
    .insert(chapters)
    .values({
      name: 'LVB Pluto',
      domain: opts.chapterDomain,
      meetingDay: 'Every 15 days',
      venue: 'Vadodara, Gujarat',
    })
    .onDuplicateKeyUpdate(keep);
  const [chapter] = await db.select().from(chapters).where(eq(chapters.domain, opts.chapterDomain));
  if (!chapter) throw new Error('Chapter seed failed');
  const chapterId = chapter.id;

  await db
    .insert(users)
    .values({
      id: randomUUID(),
      chapterId,
      name: opts.superAdminName ?? 'Super Admin',
      email: opts.superAdminEmail.toLowerCase(),
      status: 'invited',
      isSuperAdmin: true,
    })
    .onDuplicateKeyUpdate(keep);

  if (opts.superAdminPassword) {
    const email = opts.superAdminEmail.toLowerCase();
    const where = and(eq(users.chapterId, chapterId), eq(users.email, email));
    const [admin] = await db.select({ id: users.id, status: users.status }).from(users).where(where);
    if (admin) {
      await ensureCredential(db, admin.id, opts.superAdminPassword);
      if (admin.status === 'invited')
        await db.update(users).set({ status: 'active', emailVerified: true }).where(where);
    }
  }

  await db
    .insert(categories)
    .values(CATEGORIES.map((c) => ({ ...c, chapterId })))
    .onDuplicateKeyUpdate(keep);

  await db
    .insert(chapterTeams)
    .values(
      TEAMS.map((name, position) => ({
        chapterId,
        name,
        position,
        leadTitle: name === 'Leadership Team' ? null : `${name} Lead`,
        memberTitle: name === 'Leadership Team' ? null : `${name} Member`,
      })),
    )
    .onDuplicateKeyUpdate(keep);

  await db
    .insert(settings)
    .values(settingRows().map((r) => ({ ...r, chapterId })))
    .onDuplicateKeyUpdate(keep);

  return { chapterId };
}

export type FixtureUser = {
  email: string;
  name: string;
  /** Test-only password (tests/fixtures/users.ts). */
  password: string;
  /** E.164 mobile for mobile-number login (FR-AUTH-001). */
  mobile?: string;
  /** Enrol 2FA with the fixture TOTP secret and recovery codes. */
  twoFactor?: { secret: string; backupCodes: string[] };
  superAdmin?: boolean;
  ltRole?: LtRole;
  member?: {
    business: string;
    category: string;
    city: string;
    slug?: string;
    state: 'published' | 'draft';
    suspended?: boolean;
    /** Membership expiry relative to today (default 120 days). */
    expiresInDays?: number;
  };
};

/**
 * Test data (plan/08 § Test data): Super Admin, one user per LT role, 3 members
 * (published, draft, suspended), each with a test password.
 */
export async function seedTest(db: Db, opts: SeedOptions, fixtures: FixtureUser[]) {
  const { chapterId } = await seedBase(db, opts);
  const today = todayIn();
  const cats = await db.select().from(categories).where(eq(categories.chapterId, chapterId));

  for (const f of fixtures) {
    await db
      .insert(users)
      .values({
        id: randomUUID(),
        chapterId,
        name: f.name,
        email: f.email,
        status: f.member?.suspended ? 'suspended' : 'active',
        emailVerified: true,
        isSuperAdmin: !!f.superAdmin,
        consentAt: new Date(), // test accounts: as if they agreed at their invite
      })
      .onDuplicateKeyUpdate(keep);
    const [user] = await db
      .select({ id: users.id })
      .from(users)
      .where(and(eq(users.chapterId, chapterId), eq(users.email, f.email)));
    if (!user) throw new Error(`Fixture user missing: ${f.email}`);
    await ensureCredential(db, user.id, f.password);
    if (f.twoFactor && opts.authSecret) await ensureTwoFactor(db, user.id, f.twoFactor, opts.authSecret);
    // Mobiles are unique across all chapters: only claim one nobody else has.
    if (f.mobile) {
      const [taken] = await db.select({ id: users.id }).from(users).where(eq(users.mobile, f.mobile));
      if (!taken) {
        await db
          .update(users)
          .set({ mobile: f.mobile })
          .where(and(eq(users.id, user.id), isNull(users.mobile)));
      }
    }

    if (f.ltRole) {
      const existing = await db
        .select({ id: ltTerms.id })
        .from(ltTerms)
        .where(and(eq(ltTerms.userId, user.id), eq(ltTerms.role, f.ltRole)));
      if (!existing.length) {
        await db.insert(ltTerms).values({
          chapterId,
          userId: user.id,
          role: f.ltRole,
          startsOn: addDays(today, -30),
          endsOn: addDays(today, 150),
        });
      }
    }

    if (f.member) {
      const m = f.member;
      const categoryId = cats.find((c) => c.name === m.category)?.id ?? null;
      const published = m.state === 'published';
      await db
        .insert(members)
        .values({
          chapterId,
          userId: user.id,
          businessName: m.business,
          categoryId,
          city: m.city,
          slug: m.slug ?? null,
          status: m.suspended ? 'suspended' : 'active',
          registeredOn: addDays(today, -400),
          expiresOn: addDays(today, m.expiresInDays ?? 120),
          membershipStatus: (m.expiresInDays ?? 120) <= 30 ? 'expiring_soon' : 'active',
          publishedAt: published ? new Date() : null,
        })
        .onDuplicateKeyUpdate(keep);
      const [member] = await db.select({ id: members.id }).from(members).where(eq(members.userId, user.id));
      if (!member) throw new Error(`Fixture member missing: ${f.email}`);
      const states = published ? (['draft', 'published'] as const) : (['draft'] as const);
      await db
        .insert(profiles)
        .values(
          states.map((state) => ({
            memberId: member.id,
            state,
            tagline: `${m.business}, ${m.city}`,
            // A public WhatsApp number, so quick actions (and their tracking) exist on seeded pages.
            contact: {
              phones: [{ number: f.mobile ?? '+919800000001', public: true, whatsapp: true }],
              emailPublic: false,
            },
          })),
        )
        .onDuplicateKeyUpdate(keep);
    }
  }
  return { chapterId };
}
