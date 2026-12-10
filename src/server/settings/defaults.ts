/**
 * Default value for every Super Admin setting (requirements/11, FR-SET-001–012).
 * Seeded into `settings` (one row per group + key). Features read settings through the settings
 * service from the start; 6A adds the UI and a Zod schema per group.
 */
import type { LtRole } from '../../db/schema/roles';

export const settingDefaults = {
  general: {
    chapterName: 'LVB Pluto',
    contactEmail: 'info@lvb-india.com',
    contactPhone: '+91 96245 97597',
    meetingDay: 'Every 15 days',
    meetingTime: '',
    venue: 'Vadodara, Gujarat',
    timezone: 'Asia/Kolkata',
    dateFormat: 'DD MMM YYYY',
  },
  branding: {
    layouts: ['classic', 'spotlight', 'compact'],
    accents: ['#0B4A6B', '#1A6E9C', '#1F7A3A', '#7A2E8E', '#A10E16'],
    allowCustomAccent: false,
    footerText: 'Proud member of LVB Pluto, Vadodara',
  },
  member_page: {
    showBadges: true,
    showServiceHistory: true,
    showMemberSince: true,
    showChapterFooter: true,
    testimonialsEnabled: true,
    paymentsEnabled: true,
    allowedOptionalSections: [
      'gallery',
      'who_i_want_to_meet',
      'testimonials',
      'certificates',
      'downloads',
      'social',
      'payments',
    ],
    galleryLimit: 30,
    allowMembersHideBadges: false,
  },
  membership: {
    reminderDays: [30, 7, 0],
    expiringSoonDays: 30,
    /** Q8: owner to confirm; 15 days assumed. */
    graceDays: 15,
    autoHideAfterGrace: false,
    membersSeeOwnDates: true,
  },
  teams: {
    defaultTermMonths: 6,
  },
  notifications: {
    senderName: 'LVB Pluto',
    senderEmail: 'no-reply@lvbpluto.com',
    enabledTypes: [
      'enquiry',
      'expiry_30',
      'expiry_7',
      'expiry_0',
      'approval_result',
      'lt_edit',
      'status_change',
      'announcement',
      'visitor_enquiry',
    ],
    ltRecipients: [] as string[],
  },
  /**
   * Email delivery (D77, owner decision): 'server' uses the server's own configuration (SMTP_URL or SES
   * env vars); 'smtp' / 'ses' use what the Super Admin entered. Secrets are stored sealed (lib/secret-box).
   */
  email: {
    provider: 'server' as 'server' | 'smtp' | 'ses',
    smtpHost: '',
    smtpPort: 587,
    smtpSecure: false,
    smtpUser: '',
    smtpPassword: '',
    sesRegion: 'ap-south-1',
    sesAccessKeyId: '',
    sesSecretAccessKey: '',
  },
  access: {
    selfRegistration: false,
    /** Require 2FA for LT and Super Admin (FR-AUTH-007, FR-SET-007). Super Admin can switch it off. */
    ltTwoFactorRequired: true,
  },
  approvals: {
    slugNew: true,
    slugChange: true,
    firstPublish: true,
    testimonials: true,
    slugCooldownDays: 90,
    extraReservedWords: [] as string[],
  },
  chapter_home: {
    editorRoles: ['president', 'vice_president', 'secretary', 'treasurer'] as LtRole[],
  },
  security: {
    passwordMinLength: 10,
    sessionIdleMinutesAdmin: 30,
    sessionIdleDaysMember: 30,
    lockoutThreshold: 5,
    lockoutMinutes: 15,
    publicFormLimitPerHour: 5,
    /** Directory search requests per minute per IP (D73). */
    searchPerMinute: 60,
    adminIpAllowList: [] as string[],
  },
  data: {
    backupSchedule: 'daily',
    backupRetentionDays: 30,
    auditRetentionDays: 730,
    maintenanceMode: false,
    maintenanceMessage: 'We’re making a few improvements. Please check back shortly.',
  },
  seo: {
    titlePattern: '{business} — {category} in {city} | {chapter}',
    descriptionPattern: '{business}: {tagline}. {category} in {city}. Member of {chapter}.',
    defaultShareImage: '',
    allowAiCrawlers: true,
    llmsTxt: true,
    searchConsoleVerification: '',
    analyticsId: '',
  },
} as const;

export type SettingGroup = keyof typeof settingDefaults;

/** Flatten to (group, key, value) rows for seeding. */
export function settingRows() {
  return Object.entries(settingDefaults).flatMap(([group, values]) =>
    Object.entries(values).map(([key, value]) => ({ group, key, value: value as unknown })),
  );
}
