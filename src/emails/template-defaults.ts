/**
 * Default copy of every email (FR-NOTIF-007/008/012). The Super Admin edits subject, inbox preview and body
 * in 6A (/admin/settings/emails); an unedited template always follows these defaults, and "Restore
 * defaults" returns to them. Body syntax: src/emails/copy-email.tsx. Placeholders are filled by the
 * notifications service (queued emails) and src/server/email/auth-emails.ts (security emails).
 */
export type TemplateVar = { label: string; sample: string | string[] };
export type TemplateDefault = {
  key: string;
  label: string;
  /** Who receives it, shown in the editor. */
  to: string;
  subject: string;
  preview: string;
  bodyMd: string;
  vars: Record<string, TemplateVar>;
};

const chapter: TemplateVar = { label: 'Chapter name', sample: 'LVB Pluto' };
const name: TemplateVar = { label: 'Recipient’s first name', sample: 'Meghna' };
const link = (label: string): TemplateVar => ({ label, sample: 'https://lvbpluto.com/app' });
const expiry = {
  name,
  chapter,
  expiresOn: { label: 'Expiry date', sample: '15 Jan 2027' },
  daysLeft: { label: 'Days left', sample: '30' },
  when: { label: '“in 30 days” or “today”', sample: 'in 30 days' },
  contact: { label: 'Who to contact', sample: 'the LT' },
  link: link('Membership screen link'),
};
/** Notices: the app writes greeting and message (they depend on what happened); the copy frames them. */
const notice = {
  chapter,
  heading: { label: 'Heading written by the app', sample: 'Your page is live' },
  message: { label: 'Message written by the app', sample: 'Hi Meghna,\n\nVisitors can now see your page.' },
  buttonLabel: { label: 'Button text', sample: 'Open my page' },
  link: link('Button link'),
  note: { label: 'Small print written by the app', sample: '' },
};
const noticeBody = '# {{heading}}\n\n{{message}}\n\n[{{buttonLabel}}]({{link}})\n\n~ {{note}}';
const expiryBody = (validity: string) =>
  `# {{heading}}\n\nHi {{name}}, your {{chapter}} membership ${validity} **{{expiresOn}}**.\n\nTo renew, contact **{{contact}}**. Renewing keeps your member page live and your enquiries coming in.\n\n[See my membership]({{link}})\n\n~ You get this reminder 30 days, 7 days and on the day your membership ends.`;

export const emailTemplateDefaults: TemplateDefault[] = [
  {
    key: 'invite',
    label: 'Invitation',
    to: 'New member',
    subject: 'You’re invited to your {{chapter}} member page',
    preview: 'Set your password to get started with your member page.',
    bodyMd:
      '# Welcome to {{chapter}}, {{name}}\n\n{{invitedBy}} has set up your member account. Set a password to manage your page, see enquiries and share your link.\n\n[Set my password]({{link}})\n\n~ This link works once and expires in 7 days. If it has expired, ask your LT to resend it.',
    vars: {
      name,
      chapter,
      invitedBy: { label: 'Who invited them', sample: 'Harun Kazi' },
      link: link('Set-password link'),
    },
  },
  {
    key: 'password_reset',
    label: 'Password reset',
    to: 'Member who asked',
    subject: 'Reset your {{chapter}} password',
    preview: 'Use this link to choose a new password.',
    bodyMd:
      '# Reset your password\n\nHi {{name}}, use this link to choose a new password.\n\n[Reset password]({{link}})\n\n~ It works once and expires in 30 minutes. Resetting logs you out on other devices. If you didn’t ask for this, you can ignore this email.',
    vars: { name, chapter, link: link('Reset link') },
  },
  {
    key: 'otp',
    label: 'Login code',
    to: 'Member logging in with an emailed code, or an account with two-step verification asking for its code by email',
    subject: 'Your {{chapter}} login code: {{code}}',
    preview: 'Your login code is {{code}}',
    bodyMd:
      '# Your login code\n\nEnter this code to log in:\n\n## {{code}}\n\n~ It expires in 10 minutes and works once. Never share this code with anyone.',
    vars: { chapter, code: { label: 'The 6-digit code', sample: '482913' } },
  },
  {
    key: 'new_device',
    label: 'New login alert',
    to: 'Account owner',
    subject: 'New login to your {{chapter}} account on {{device}}',
    preview: 'New login on {{device}}',
    bodyMd:
      '# New login to your account\n\nHi {{name}}, your {{chapter}} account was just used to log in on **{{device}}** ({{time}}).\n\nIf this was you, there’s nothing to do.\n\nIf it wasn’t, reset your password now. That logs you out everywhere.\n\n[Reset my password]({{link}})',
    vars: {
      name,
      chapter,
      device: { label: 'Browser and system', sample: 'Chrome on Windows' },
      time: { label: 'When', sample: '9 Dec 2026, 8:40 pm' },
      link: link('Reset link'),
    },
  },
  {
    key: 'change_email',
    label: 'Confirm new email',
    to: 'The new address',
    subject: 'Confirm your new email address',
    preview: 'Confirm your new email address.',
    bodyMd:
      '# Confirm your new email address\n\nHi {{name}}, tap below to use this address for your {{chapter}} account.\n\n[Confirm email address]({{link}})\n\n~ The link expires in 1 hour. If you didn’t ask for this, ignore this email: nothing changes.',
    vars: { name, chapter, link: link('Confirmation link') },
  },
  {
    key: 'enquiry',
    label: 'New enquiry',
    to: 'Member',
    subject: 'New enquiry from {{enquirerName}}',
    preview: '{{enquirerName}}: {{message}}',
    bodyMd:
      '# New enquiry from {{enquirerName}}\n\nHi {{name}}, someone contacted you from your page.\n\n{{details}}\n\n> {{message}}\n\n[Reply on WhatsApp]({{whatsappLink}})\n\n[Reply by email]({{replyLink}})\n\n~ [Open your inbox]({{inboxLink}}) to mark it replied.\n\n~ Sent from {{pageLink}}',
    vars: {
      name,
      enquirerName: { label: 'Enquirer’s name', sample: 'Rakesh Mehta' },
      details: {
        label: 'Phone, email, service and time, one per line',
        sample: [
          'Phone: +91 98240 12345',
          'Email: rakesh@mehta.in',
          'Service: Wedding planning',
          'Received: 9 Dec 2026, 8:40 pm',
        ],
      },
      message: { label: 'Their message', sample: 'Please call me about a function in March.' },
      whatsappLink: link('WhatsApp reply link'),
      replyLink: link('Email reply link (empty if they gave no email)'),
      inboxLink: link('Inbox link'),
      pageLink: {
        label: 'The page they wrote from',
        sample: 'https://lvbpluto.com/cherish-events-by-meghna',
      },
    },
  },
  {
    key: 'expiry_30',
    label: 'Membership: 30 days left',
    to: 'Member',
    subject: 'Your {{chapter}} membership expires in {{daysLeft}} days',
    preview: 'Your membership expires {{when}} ({{expiresOn}}).',
    bodyMd: expiryBody('is valid until'),
    vars: { ...expiry, heading: { label: 'Heading', sample: 'Your membership expires in 30 days' } },
  },
  {
    key: 'expiry_7',
    label: 'Membership: 7 days left',
    to: 'Member',
    subject: 'Urgent: your membership expires in {{daysLeft}} days',
    preview: 'Your membership expires {{when}} ({{expiresOn}}).',
    bodyMd: expiryBody('is valid until'),
    vars: {
      ...expiry,
      daysLeft: { label: 'Days left', sample: '7' },
      when: { label: '“in 7 days”', sample: 'in 7 days' },
      heading: { label: 'Heading', sample: 'Urgent: your membership expires in 7 days' },
    },
  },
  {
    key: 'expiry_0',
    label: 'Membership: expires today',
    to: 'Member',
    subject: 'Your {{chapter}} membership expires today',
    preview: 'Your membership expires today ({{expiresOn}}).',
    bodyMd: expiryBody('expires'),
    vars: {
      ...expiry,
      daysLeft: { label: 'Days left', sample: '0' },
      when: { label: '“today”', sample: 'today' },
      heading: { label: 'Heading', sample: 'Your membership expires today' },
    },
  },
  {
    key: 'expiry_lt',
    label: 'Memberships to renew (LT summary)',
    to: 'LT',
    subject: 'Memberships to renew: {{count}}',
    preview: '{{count}} memberships to renew',
    bodyMd:
      '# Memberships to renew\n\nHi {{name}}, these memberships reached a reminder today:\n\n{{list}}\n\n[Open the membership list]({{link}})',
    vars: {
      name,
      count: { label: 'How many', sample: '2' },
      list: {
        label: 'One line per member',
        sample: [
          'Meghna Shah · Cherish Events — 15 Jan 2027 (30 days)',
          'Irfan Pathan · Pixelbird — 22 Dec 2026 (7 days)',
        ],
      },
      link: link('Membership list link'),
    },
  },
  {
    key: 'approval_result',
    label: 'Approval result',
    to: 'Member',
    subject: 'Your {{item}} was {{result}}',
    preview: '{{message}}',
    bodyMd: noticeBody,
    vars: {
      ...notice,
      item: { label: 'What was decided', sample: 'page' },
      result: { label: '“approved” or “not approved”', sample: 'approved' },
    },
  },
  {
    key: 'lt_edit',
    label: 'LT edited a page',
    to: 'Member',
    subject: 'Your page was updated by {{ltRole}}',
    preview: '{{message}}',
    bodyMd: noticeBody,
    vars: { ...notice, ltRole: { label: 'LT role', sample: 'Secretary' } },
  },
  {
    key: 'status_change',
    label: 'Membership status changed',
    to: 'Member',
    subject: 'Your {{chapter}} membership status changed',
    preview: '{{message}}',
    bodyMd: noticeBody,
    vars: notice,
  },
  {
    key: 'announcement',
    label: 'Announcement',
    to: 'Members',
    subject: '{{title}}',
    preview: '{{message}}',
    bodyMd: noticeBody,
    vars: {
      ...notice,
      title: { label: 'Announcement title', sample: 'Meeting moved to Thursday' },
      heading: { label: 'Announcement title', sample: 'Meeting moved to Thursday' },
      message: {
        label: 'Announcement text and sender',
        sample: 'This week’s meeting is on Thursday, 7:30 AM.\n\n— Harun Kazi, LVB Pluto',
      },
      buttonLabel: { label: 'Button text', sample: 'Open the app' },
      note: {
        label: 'Small print',
        sample: 'You can turn off announcement emails in the app under Profile → Notifications.',
      },
    },
  },
  {
    key: 'visitor_enquiry',
    label: 'Visit / join request',
    to: 'LT recipients',
    subject: 'New {{kind}} request from {{enquirerName}}',
    preview: '{{enquirerName}} wants to {{kind}} the chapter.',
    bodyMd: noticeBody,
    vars: {
      ...notice,
      kind: { label: '“visit” or “join”', sample: 'visit' },
      enquirerName: { label: 'Their name', sample: 'Nisha Rathod' },
    },
  },
];

export const templateDefault = (key: string) => emailTemplateDefaults.find((t) => t.key === key);
