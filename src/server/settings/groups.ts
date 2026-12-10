import { z } from 'zod';
import type { IconName } from '@/components/ui/icon';
import type { SettingGroup } from './defaults';

/**
 * The settings screens (FR-SET-001–013): one entry per group, one field per setting. The Zod schema is
 * derived from each field's kind and limits, so the screen and the server check can't disagree.
 * Only settings that change something are listed; the rest are decisions in dev/CURRENT-STATUS.md (D80).
 */
export type FieldKind =
  | 'text'
  | 'textarea'
  | 'email'
  | 'url'
  | 'number'
  | 'bool'
  | 'choice'
  | 'multi'
  | 'list'
  | 'emails'
  | 'numbers'
  | 'colors'
  | 'secret';

export type FieldDef = {
  key: string;
  label: string;
  help?: string;
  kind: FieldKind;
  min?: number;
  max?: number;
  suffix?: string;
  options?: { value: string; label: string }[];
  /** Shown only while another field of the group has this value. */
  when?: { key: string; is: string | boolean };
};

export type GroupDef = {
  id: SettingGroup;
  title: string;
  description: string;
  icon: IconName;
  fields: FieldDef[];
  /** Changing it changes public pages (FR-SET-014): they are refreshed on save. */
  publicPages?: boolean;
  /** Extra links shown under the form. */
  links?: { href: string; label: string }[];
};

const NOTIFICATION_TYPES = [
  { value: 'enquiry', label: 'New enquiry (to the member)' },
  { value: 'expiry_30', label: 'Membership: 30 days left' },
  { value: 'expiry_7', label: 'Membership: 7 days left' },
  { value: 'expiry_0', label: 'Membership: expires today' },
  { value: 'approval_result', label: 'Approval results' },
  { value: 'lt_edit', label: 'LT edited a page' },
  { value: 'status_change', label: 'Membership status changed' },
  { value: 'announcement', label: 'Announcements' },
  { value: 'visitor_enquiry', label: 'Visit and join requests (to the LT)' },
];
/** Types the Super Admin can switch off; security emails and the LT renewal summary always go. */
export const OPTIONAL_EMAIL_TYPES = NOTIFICATION_TYPES.map((t) => t.value);

export const SETTING_GROUPS: GroupDef[] = [
  {
    id: 'general',
    title: 'General',
    description: 'Chapter name, meeting and contact details shown on the website.',
    icon: 'building',
    publicPages: true,
    fields: [
      { key: 'chapterName', label: 'Chapter name', kind: 'text', min: 2, max: 120 },
      {
        key: 'meetingDay',
        label: 'Meeting day',
        kind: 'text',
        max: 40,
        help: 'For example “Alternate Wednesdays”.',
      },
      { key: 'meetingTime', label: 'Meeting time', kind: 'text', max: 20, help: 'For example “7:30 AM”.' },
      { key: 'venue', label: 'Venue', kind: 'text', max: 160 },
      { key: 'contactEmail', label: 'Chapter email', kind: 'email', help: 'Shown on the Contact page.' },
      {
        key: 'contactPhone',
        label: 'Chapter phone',
        kind: 'text',
        max: 20,
        help: 'Shown on the Contact page.',
      },
    ],
  },
  {
    id: 'branding',
    title: 'Branding',
    description: 'Accent colours members can choose for their page.',
    icon: 'palette',
    publicPages: true,
    fields: [
      {
        key: 'accents',
        label: 'Approved accent colours',
        kind: 'colors',
        min: 1,
        max: 8,
        help: 'Members pick one of these. Dark colours keep white text readable.',
      },
    ],
  },
  {
    id: 'member_page',
    title: 'Member pages',
    description: 'What every member page shows, and what members may add.',
    icon: 'user',
    publicPages: true,
    fields: [
      { key: 'showBadges', label: 'Show chapter role badges', kind: 'bool' },
      {
        key: 'allowMembersHideBadges',
        label: 'Members may hide their own badges',
        kind: 'bool',
        when: { key: 'showBadges', is: true },
      },
      { key: 'showServiceHistory', label: 'Show “Chapter service” history', kind: 'bool' },
      { key: 'showMemberSince', label: 'Show “Member since”', kind: 'bool' },
      { key: 'testimonialsEnabled', label: 'Testimonials section', kind: 'bool' },
      { key: 'paymentsEnabled', label: 'Payments section', kind: 'bool' },
      {
        key: 'allowedOptionalSections',
        label: 'Optional sections members can add',
        kind: 'multi',
        options: [
          { value: 'gallery', label: 'Gallery' },
          { value: 'who_i_want_to_meet', label: 'Who I want to meet' },
          { value: 'testimonials', label: 'Testimonials' },
          { value: 'certificates', label: 'Certificates' },
          { value: 'downloads', label: 'Downloads' },
          { value: 'social', label: 'Social links' },
          { value: 'payments', label: 'Payments' },
        ],
      },
      {
        key: 'galleryLimit',
        label: 'Gallery photo limit',
        kind: 'number',
        min: 0,
        max: 100,
        suffix: 'photos',
        help: 'Lowering it keeps existing photos; members can’t add more until under the limit.',
      },
    ],
  },
  {
    id: 'membership',
    title: 'Membership',
    description: 'Reminder schedule, grace period and what members see.',
    icon: 'calendar',
    fields: [
      {
        key: 'reminderDays',
        label: 'Reminder days before expiry',
        kind: 'numbers',
        min: 0,
        max: 90,
        help: 'Up to 5 values, for example 30, 7, 0 (0 = on the day).',
      },
      {
        key: 'expiringSoonDays',
        label: '“Expiring soon” from',
        kind: 'number',
        min: 1,
        max: 90,
        suffix: 'days before',
      },
      {
        key: 'graceDays',
        label: 'Grace period',
        kind: 'number',
        min: 0,
        max: 90,
        suffix: 'days after expiry',
      },
      {
        key: 'autoHideAfterGrace',
        label: 'Hide the page automatically after the grace period',
        kind: 'bool',
        help: 'Off: the LT dashboard asks the LT to decide.',
      },
      { key: 'membersSeeOwnDates', label: 'Members see their own membership dates', kind: 'bool' },
    ],
  },
  {
    id: 'teams',
    title: 'Chapter teams',
    description: 'Defaults for team and LT terms.',
    icon: 'users',
    fields: [
      {
        key: 'defaultTermMonths',
        label: 'Default term length',
        kind: 'number',
        min: 1,
        max: 24,
        suffix: 'months',
      },
    ],
    links: [
      { href: '/lt/teams', label: 'Manage teams' },
      { href: '/lt/terms', label: 'LT terms overview' },
    ],
  },
  {
    id: 'notifications',
    title: 'Notifications',
    description: 'Sender, which emails go out, and who hears about visitors.',
    icon: 'bell',
    fields: [
      { key: 'senderName', label: 'Sender name', kind: 'text', min: 2, max: 60 },
      {
        key: 'senderEmail',
        label: 'Sender email',
        kind: 'email',
        help: 'Must be an address your email service is allowed to send from.',
      },
      {
        key: 'enabledTypes',
        label: 'Emails that are sent',
        kind: 'multi',
        options: NOTIFICATION_TYPES,
        help: 'Login codes, links and other security emails always go out.',
      },
      {
        key: 'ltRecipients',
        label: 'Visitor and join requests go to',
        kind: 'emails',
        max: 10,
        help: 'Leave empty to email the President, VP and Secretary.',
      },
    ],
    links: [{ href: '/admin/settings/emails', label: 'Edit email templates' }],
  },
  {
    id: 'email',
    title: 'Email delivery',
    description: 'The service that sends the site’s emails.',
    icon: 'mail',
    fields: [
      {
        key: 'provider',
        label: 'Send emails with',
        kind: 'choice',
        options: [
          { value: 'server', label: 'Server setting (default)' },
          { value: 'smtp', label: 'SMTP server' },
          { value: 'ses', label: 'Amazon SES' },
        ],
      },
      { key: 'smtpHost', label: 'SMTP host', kind: 'text', max: 200, when: { key: 'provider', is: 'smtp' } },
      {
        key: 'smtpPort',
        label: 'Port',
        kind: 'number',
        min: 1,
        max: 65535,
        when: { key: 'provider', is: 'smtp' },
      },
      {
        key: 'smtpSecure',
        label: 'Use TLS from the start (port 465)',
        kind: 'bool',
        when: { key: 'provider', is: 'smtp' },
        help: 'Off for port 587: the connection is upgraded with STARTTLS.',
      },
      { key: 'smtpUser', label: 'Username', kind: 'text', max: 200, when: { key: 'provider', is: 'smtp' } },
      { key: 'smtpPassword', label: 'Password', kind: 'secret', when: { key: 'provider', is: 'smtp' } },
      { key: 'sesRegion', label: 'AWS region', kind: 'text', max: 40, when: { key: 'provider', is: 'ses' } },
      {
        key: 'sesAccessKeyId',
        label: 'Access key ID',
        kind: 'text',
        max: 128,
        when: { key: 'provider', is: 'ses' },
      },
      {
        key: 'sesSecretAccessKey',
        label: 'Secret access key',
        kind: 'secret',
        when: { key: 'provider', is: 'ses' },
      },
    ],
  },
  {
    id: 'access',
    title: 'Roles and access',
    description: 'Two-factor authentication for the LT and Super Admin.',
    icon: 'shield',
    fields: [
      {
        key: 'ltTwoFactorRequired',
        label: 'Require two-factor authentication for LT and Super Admin',
        kind: 'bool',
        help: 'Strongly recommended. When on, LT members without it are asked to set it up at their next login.',
      },
    ],
    links: [{ href: '/lt/terms', label: 'LT terms overview' }],
  },
  {
    id: 'approvals',
    title: 'Approvals',
    description: 'What needs LT approval before it goes live.',
    icon: 'check',
    fields: [
      { key: 'firstPublish', label: 'First publish of a page needs approval', kind: 'bool' },
      {
        key: 'slugCooldownDays',
        label: 'Page address change limit',
        kind: 'number',
        min: 0,
        max: 365,
        suffix: 'days between changes',
      },
      {
        key: 'extraReservedWords',
        label: 'Extra reserved words',
        kind: 'list',
        max: 50,
        help: 'Words that can’t be a page address, in addition to the built-in list.',
      },
    ],
  },
  {
    id: 'chapter_home',
    title: 'Chapter home page',
    description: 'Who may edit the home page.',
    icon: 'home',
    publicPages: true,
    fields: [
      {
        key: 'editorRoles',
        label: 'LT roles that can edit the home page',
        kind: 'multi',
        options: [
          { value: 'president', label: 'President' },
          { value: 'vice_president', label: 'Vice President' },
          { value: 'secretary', label: 'Secretary' },
          { value: 'treasurer', label: 'Treasurer' },
        ],
        help: 'The Super Admin can always edit it.',
      },
    ],
    links: [{ href: '/lt/chapter', label: 'Edit the home page' }],
  },
  {
    id: 'security',
    title: 'Security',
    description: 'Passwords, sessions, lockout and rate limits.',
    icon: 'lock',
    fields: [
      {
        key: 'passwordMinLength',
        label: 'Minimum password length',
        kind: 'number',
        min: 8,
        max: 64,
        suffix: 'characters',
      },
      {
        key: 'sessionIdleMinutesAdmin',
        label: 'LT and Super Admin idle timeout',
        kind: 'number',
        min: 5,
        max: 240,
        suffix: 'minutes',
      },
      {
        key: 'lockoutThreshold',
        label: 'Lock login after',
        kind: 'number',
        min: 3,
        max: 20,
        suffix: 'failed attempts',
      },
      { key: 'lockoutMinutes', label: 'Lock for', kind: 'number', min: 1, max: 240, suffix: 'minutes' },
      {
        key: 'publicFormLimitPerHour',
        label: 'Enquiries per person per hour',
        kind: 'number',
        min: 1,
        max: 50,
        help: 'Member enquiry and visit/join forms.',
      },
      {
        key: 'searchPerMinute',
        label: 'Directory searches per visitor per minute',
        kind: 'number',
        min: 10,
        max: 600,
      },
    ],
  },
  {
    id: 'data',
    title: 'Data and maintenance',
    description: 'Backups, export everything, or close the public site for maintenance.',
    icon: 'box',
    fields: [
      {
        key: 'maintenanceMode',
        label: 'Maintenance mode',
        kind: 'bool',
        help: 'Public pages show the message below (HTTP 503). Logging in and the apps keep working.',
      },
      { key: 'maintenanceMessage', label: 'Maintenance message', kind: 'textarea', min: 5, max: 300 },
      {
        key: 'backupRetentionDays',
        label: 'Keep backups for',
        kind: 'number',
        min: 7,
        max: 365,
        suffix: 'days',
        help: 'A backup runs every night at 02:00. Older backups are deleted after each run.',
      },
    ],
  },
  {
    id: 'seo',
    title: 'SEO and AI search',
    description: 'Page titles, descriptions and search-engine access.',
    icon: 'globe',
    publicPages: true,
    fields: [
      {
        key: 'titlePattern',
        label: 'Member page title',
        kind: 'text',
        max: 120,
        help: 'Placeholders: {business} {name} {category} {city} {chapter}. Kept under 60 characters.',
      },
      {
        key: 'descriptionPattern',
        label: 'Member page description',
        kind: 'textarea',
        max: 300,
        help: 'Placeholders as above plus {tagline}. Kept under 160 characters.',
      },
      { key: 'defaultShareImage', label: 'Default share image (link)', kind: 'url' },
      {
        key: 'allowAiCrawlers',
        label: 'Allow AI search crawlers',
        kind: 'bool',
        help: 'GPTBot, ClaudeBot, PerplexityBot, Google-Extended. Off blocks them in robots.txt.',
      },
      { key: 'llmsTxt', label: 'Publish llms.txt', kind: 'bool' },
      {
        key: 'searchConsoleVerification',
        label: 'Google Search Console verification code',
        kind: 'text',
        max: 100,
      },
    ],
  },
];

export const groupDef = (id: string) => SETTING_GROUPS.find((g) => g.id === id);

/** Server-side check for one group, derived from its fields. */
export function groupSchema(def: GroupDef) {
  const shape: Record<string, z.ZodType> = {};
  for (const f of def.fields) shape[f.key] = fieldSchema(f);
  return z.object(shape);
}

const listItem = z.string().trim().min(1).max(60);
const values = (f: FieldDef) => (f.options ?? []).map((o) => o.value) as [string, ...string[]];

function fieldSchema(f: FieldDef): z.ZodType {
  const min = f.min ?? 0;
  const max = f.max ?? 200;
  switch (f.kind) {
    case 'text':
    case 'textarea':
      return z
        .string()
        .trim()
        .min(min, min ? `At least ${min} characters` : undefined)
        .max(max, `At most ${max} characters`);
    case 'email':
      return z.union([z.literal(''), z.email('Enter a valid email address')]);
    case 'url':
      return z.union([z.literal(''), z.url({ protocol: /^https$/, message: 'Enter an https:// link' })]);
    case 'number':
      return z.coerce
        .number({ message: 'Enter a number' })
        .int('Whole numbers only')
        .min(min, `${min} or more`)
        .max(max, `${max} or less`);
    case 'bool':
      return z.boolean();
    case 'choice':
      return z.enum(values(f));
    case 'multi':
      return z.array(z.enum(values(f))).transform((a) => [...new Set(a)]);
    case 'list':
      return z.array(listItem.toLowerCase()).max(max, `At most ${max}`);
    case 'emails':
      return z.array(z.email('One of the addresses isn’t valid')).max(max, `At most ${max}`);
    case 'numbers':
      return z
        .array(z.coerce.number().int().min(min, `${min} or more`).max(max, `${max} or less`))
        .min(1, 'Add at least one')
        .max(5, 'At most 5')
        .transform((a) => [...new Set(a)].sort((x, y) => y - x));
    case 'colors':
      return z
        .array(z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Colours look like #0B4A6B'))
        .min(min, 'Keep at least one colour')
        .max(max, `At most ${max}`);
    case 'secret':
      return z.string().max(500);
  }
}
