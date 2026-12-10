import type { FixtureUser } from '../../src/db/seed';

/** Test-only password for every fixture account (never used outside local/test databases). */
export const FIXTURE_PASSWORD = 'Pluto-Test-2026!';

/** Test-only 2FA (32 characters, as Better Auth generates). Add to an authenticator app via the otpauth link in CLAUDE.md. */
export const FIXTURE_TOTP_SECRET = 'LVBPlutoTestTotpSecretKey2026XYZ';
export const FIXTURE_BACKUP_CODES = Array.from({ length: 10 }, (_, i) => `TEST${i}-CODE${i}`);
const twoFactor = { secret: FIXTURE_TOTP_SECRET, backupCodes: FIXTURE_BACKUP_CODES };

/** Test accounts (plan/08 § Test data). Super Admin, President, VP and Treasurer have 2FA; the Secretary doesn't (tests forced setup). */
export const fixtureUsers: FixtureUser[] = [
  {
    email: 'admin@test.local',
    twoFactor,
    password: FIXTURE_PASSWORD,
    name: 'Test Super Admin',
    superAdmin: true,
  },
  {
    password: FIXTURE_PASSWORD,
    email: 'president@test.local',
    twoFactor,
    name: 'Dr. Suhani Nayak',
    ltRole: 'president',
    member: {
      business: 'Luxor Hospital',
      category: 'Healthcare',
      city: 'Vadodara',
      slug: 'luxor-hospital',
      state: 'published',
    },
  },
  {
    password: FIXTURE_PASSWORD,
    email: 'vp@test.local',
    twoFactor,
    name: 'Dr. Aesha Patel',
    ltRole: 'vice_president',
    member: { business: 'Monarch Dental Clinic', category: 'Healthcare', city: 'Vadodara', state: 'draft' },
  },
  {
    password: FIXTURE_PASSWORD,
    email: 'secretary@test.local',
    name: 'Test Secretary',
    ltRole: 'secretary',
    member: { business: 'Secretary Services', category: 'Finance', city: 'Vadodara', state: 'draft' },
  },
  {
    password: FIXTURE_PASSWORD,
    email: 'treasurer@test.local',
    twoFactor,
    name: 'Test Treasurer',
    ltRole: 'treasurer',
    member: { business: 'Treasurer Advisory', category: 'Finance', city: 'Vadodara', state: 'draft' },
  },
  {
    password: FIXTURE_PASSWORD,
    email: 'member.published@test.local',
    mobile: '+919824012345',
    name: 'Ankit Parikh',
    member: {
      business: 'Bytenap Networks',
      category: 'Technology',
      city: 'Vadodara',
      slug: 'bytenap-networks',
      state: 'published',
    },
  },
  {
    password: FIXTURE_PASSWORD,
    email: 'member.draft@test.local',
    name: 'Irfan Pathan',
    member: {
      business: 'Pixelbird',
      category: 'Technology',
      city: 'Vadodara',
      state: 'draft',
      expiresInDays: 20,
    },
  },
  {
    password: FIXTURE_PASSWORD,
    email: 'member.suspended@test.local',
    name: 'Kaushik Ramchandani',
    member: {
      business: 'J K Enterprise',
      category: 'Trade & Supply',
      city: 'Vadodara',
      slug: 'jk-enterprise',
      state: 'published',
      suspended: true,
    },
  },
  // Plain draft members without 2FA, one per browser project (editor, sections, publish, enquiry specs).
  {
    password: FIXTURE_PASSWORD,
    email: 'member.link1@test.local',
    name: 'Tushar Malik',
    member: {
      business: 'Creative Concepts',
      category: 'Design & Creative',
      city: 'Vadodara',
      state: 'draft',
    },
  },
  {
    password: FIXTURE_PASSWORD,
    email: 'member.link2@test.local',
    name: 'Amit Patel',
    member: {
      business: 'Meetsun Renewable Technology',
      category: 'Energy',
      city: 'Vadodara',
      state: 'draft',
    },
  },
];
