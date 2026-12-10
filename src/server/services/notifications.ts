import { eq } from 'drizzle-orm';
import type { Db } from '@/db';
import { members, notificationLog, pushSubscriptions, userNotifications, users } from '@/db/schema';
import type { CopyVars } from '@/emails/copy-email';
import { getQueue } from '@/jobs/queues';
import { OPTIONAL_EMAIL_TYPES } from '@/server/settings/groups';
import { getSetting } from '@/server/settings';
import { composeEmail } from './email-copy';
import { sendChapterMail } from './mail-delivery';
import { formatPhone } from '@/lib/format';

/**
 * Notifications (FR-NOTIF-002/006/009/010/011). Every email goes through `notify`: suppression is decided
 * here so no feature can bypass it, every email gets a `notification_log` row (suppressed ones too), and
 * sending happens in the worker with 3 attempts and exponential backoff. The copy is the Super Admin's
 * (FR-NOTIF-012, services/email-copy.ts); this file only turns each type's data into placeholder values.
 */

/** An email whose greeting and message the app writes (they depend on what happened). */
export type NoticeData = {
  preview: string;
  heading: string;
  paragraphs: string[];
  button?: { label: string; href: string };
  note?: string;
};
export type EnquiryData = {
  memberFirst: string;
  enquirerName: string;
  phone: string;
  email: string | null;
  service: string | null;
  message: string;
  time: string;
  pageUrl: string | null;
  inboxUrl: string;
};
export type ExpiryData = {
  name: string;
  expiresOn: string;
  daysLeft: number;
  contact: string;
  urgent: boolean;
  appUrl: string;
};
export type ExpiryLtData = {
  name: string;
  rows: { member: string; business: string; expiresOn: string; daysLeft: number; url: string }[];
  listUrl: string;
};

export type Notifications = {
  enquiry: EnquiryData;
  expiry_30: ExpiryData;
  expiry_7: ExpiryData;
  expiry_0: ExpiryData;
  expiry_lt: ExpiryLtData;
  approval_result: NoticeData & { item: string; result: string };
  lt_edit: NoticeData & { ltRole: string };
  status_change: NoticeData;
  announcement: NoticeData & { title: string };
  visitor_enquiry: NoticeData & { kind: string; enquirerName: string };
};
export type NotificationType = keyof Notifications;
/** FR-NOTIF-013: the only email type a member can switch off. */
const OPTIONAL: NotificationType[] = ['announcement'];

const notice = (p: NoticeData): CopyVars => ({
  heading: p.heading,
  message: p.paragraphs.join('\n\n'),
  buttonLabel: p.button?.label,
  link: p.button?.href,
  note: p.note,
});
const expiry = (p: ExpiryData): CopyVars => {
  const when = p.daysLeft <= 0 ? 'today' : `in ${p.daysLeft} ${p.daysLeft === 1 ? 'day' : 'days'}`;
  return {
    name: p.name,
    expiresOn: p.expiresOn,
    daysLeft: String(p.daysLeft),
    when,
    contact: p.contact,
    link: p.appUrl,
    heading: `${p.urgent ? 'Urgent: your' : 'Your'} membership expires ${when}`,
  };
};

/** Placeholder values per type (names match src/emails/template-defaults.ts). */
const VARS: { [K in NotificationType]: (p: Notifications[K]) => CopyVars } = {
  enquiry: (p) => ({
    name: p.memberFirst,
    enquirerName: p.enquirerName,
    details: [
      `Phone: ${formatPhone(p.phone)}`,
      p.email ? `Email: ${p.email}` : '',
      p.service ? `Service: ${p.service}` : '',
      `Received: ${p.time}`,
    ].filter(Boolean),
    message: p.message,
    whatsappLink: `https://wa.me/${p.phone.replace(/\D/g, '')}?text=${encodeURIComponent(
      `Hi ${p.enquirerName.split(' ')[0]}, thanks for your enquiry${p.service ? ` about ${p.service}` : ''}.`,
    )}`,
    replyLink: p.email ? `mailto:${p.email}` : '',
    inboxLink: p.inboxUrl,
    pageLink: p.pageUrl,
  }),
  expiry_30: expiry,
  expiry_7: expiry,
  expiry_0: expiry,
  expiry_lt: (p) => ({
    name: p.name,
    count: String(p.rows.length),
    list: p.rows.map(
      (r) =>
        `${r.member} · ${r.business} — ${r.expiresOn} (${r.daysLeft <= 0 ? 'today' : `${r.daysLeft} days`})`,
    ),
    link: p.listUrl,
  }),
  approval_result: (p) => ({ ...notice(p), item: p.item, result: p.result }),
  lt_edit: (p) => ({ ...notice(p), ltRole: p.ltRole }),
  status_change: notice,
  announcement: (p) => ({ ...notice(p), title: p.title }),
  visitor_enquiry: (p) => ({ ...notice(p), kind: p.kind, enquirerName: p.enquirerName }),
};

export type EmailJob<K extends NotificationType = NotificationType> = {
  logId: number;
  type: K;
  to: string;
  chapterId: number;
  data: Notifications[K];
};

/** Who mustn't get this email, and why (null = send). */
async function suppression(db: Db, userId: string, type: NotificationType) {
  const [u] = await db
    .select({
      email: users.email,
      status: users.status,
      bounced: users.emailBouncedAt,
      announcementEmails: users.announcementEmails,
      memberStatus: members.status,
    })
    .from(users)
    .leftJoin(members, eq(members.userId, users.id))
    .where(eq(users.id, userId));
  if (!u) return { to: null, reason: 'Unknown recipient' };
  // FR-NOTIF-006: suspended or deactivated members get no enquiry, expiry, announcement or status emails.
  if (
    u.status === 'suspended' ||
    u.status === 'deactivated' ||
    u.memberStatus === 'suspended' ||
    u.memberStatus === 'deactivated'
  )
    return {
      to: u.email,
      reason: `Recipient is ${u.memberStatus === 'deactivated' || u.status === 'deactivated' ? 'deactivated' : 'suspended'}`,
    };
  // FR-NOTIF-009: an address that hard-bounced or complained gets nothing more (protects sending reputation).
  if (u.bounced) return { to: u.email, reason: 'Email address not reachable (bounced)' };
  if (OPTIONAL.includes(type) && !u.announcementEmails)
    return { to: u.email, reason: 'Member turned these emails off' };
  return { to: u.email, reason: null };
}

/** Queue one email to a user. Returns the log id and whether it was queued or suppressed. */
export async function notify<K extends NotificationType>(
  db: Db,
  input: {
    type: K;
    /** A user, or (FR-SET-006 chapter recipients) a plain address with no account: `toEmail`. */
    recipientUserId: string | null;
    toEmail?: string;
    chapterId: number;
    data: Notifications[K];
    dedupeKey?: string;
  },
) {
  const s = input.recipientUserId
    ? await suppression(db, input.recipientUserId, input.type)
    : { to: input.toEmail ?? null, reason: input.toEmail ? null : 'No recipient' };
  // FR-SET-006: the Super Admin can switch an email type off for the whole chapter.
  if (
    !s.reason &&
    OPTIONAL_EMAIL_TYPES.includes(input.type) &&
    !((await getSetting(db, input.chapterId, 'notifications', 'enabledTypes')) as readonly string[]).includes(
      input.type,
    )
  )
    s.reason = 'Turned off in settings';
  const suppressed = !!(s.reason || !s.to);
  let res;
  try {
    [res] = await db.insert(notificationLog).values({
      type: input.type,
      recipientUserId: input.recipientUserId,
      toEmail: s.to,
      status: suppressed ? 'suppressed' : 'queued',
      error: suppressed ? s.reason : null,
      dedupeKey: input.dedupeKey ?? null,
    });
  } catch (e) {
    // FR-NOTIF-004: a dedupe key already logged means this email was already sent (or suppressed).
    const err = e as { code?: string; cause?: { code?: string } };
    if (input.dedupeKey && (err.code ?? err.cause?.code) === 'ER_DUP_ENTRY')
      return { logId: 0, status: 'duplicate' as const };
    throw e;
  }
  if (suppressed || !s.to) return { logId: res.insertId, status: 'suppressed' as const };
  const job: EmailJob<K> = {
    logId: res.insertId,
    type: input.type,
    to: s.to,
    chapterId: input.chapterId,
    data: input.data,
  };
  await getQueue('email').add(input.type, job, { removeOnComplete: { age: 86_400 } });
  return { logId: res.insertId, status: 'queued' as const };
}

/** Subject + HTML + plain text (FR-NOTIF-011) from the chapter's copy of this email. */
export async function buildEmail<K extends NotificationType>(db: Db, job: EmailJob<K>) {
  return composeEmail(db, job.chapterId, job.type, VARS[job.type](job.data));
}

/** SES/SMTP message ids → the bare id SES reports in bounce notifications. */
export const normaliseMessageId = (id: string) => id.replace(/^</, '').replace(/>$/, '').split('@')[0] ?? id;

/** Worker side: send and record. Throws to let BullMQ retry; the last failure is logged as `failed`. */
export async function deliver(db: Db, job: EmailJob, attempt: { made: number; max: number }) {
  try {
    const mail = await buildEmail(db, job);
    const { messageId } = await sendChapterMail(db, job.chapterId, { to: job.to, ...mail });
    await db
      .update(notificationLog)
      .set({
        status: 'sent',
        providerMessageId: normaliseMessageId(messageId),
        sentAt: new Date(),
        error: null,
      })
      .where(eq(notificationLog.id, job.logId));
  } catch (e) {
    const last = attempt.made + 1 >= attempt.max;
    await db
      .update(notificationLog)
      .set({
        status: last ? 'failed' : 'queued',
        error: `Attempt ${attempt.made + 1}/${attempt.max}: ${(e as Error).message}`.slice(0, 1000),
      })
      .where(eq(notificationLog.id, job.logId));
    throw e;
  }
}

/**
 * Log an email sent outside the queue (security emails: codes and links must arrive at once).
 * Same table, so every email is visible in one place (FR-NOTIF-009).
 */
export async function logDirect(
  db: Db,
  entry: { type: string; to: string; userId?: string | null; messageId?: string; error?: string },
) {
  await db.insert(notificationLog).values({
    type: entry.type,
    recipientUserId: entry.userId ?? null,
    toEmail: entry.to,
    status: entry.error ? 'failed' : 'sent',
    providerMessageId: entry.messageId ? normaliseMessageId(entry.messageId) : null,
    error: entry.error ?? null,
    sentAt: entry.error ? null : new Date(),
  });
}

/* ── In-app and push (FR-APP-016, FR-LT-005) ───────────────────────────────────────── */

export type InApp = { kind: string; title: string; body?: string | null; link?: string | null };

/** In-app notice rows (one insert for many users). */
export async function inApp(db: Db, userIds: string[], n: InApp) {
  if (!userIds.length) return;
  await db.insert(userNotifications).values(
    userIds.map((userId) => ({
      userId,
      kind: n.kind,
      title: n.title.slice(0, 160),
      body: n.body ?? null,
      link: n.link ?? null,
    })),
  );
}

export type PushPayload = { title: string; body: string; url: string; tag?: string };
export type PushJob = { userId: string; payload: PushPayload };

/** Queue a push to every device the user allowed (nothing if they have none). */
export async function push(db: Db, userId: string, payload: PushPayload) {
  const [any] = await db
    .select({ id: pushSubscriptions.id })
    .from(pushSubscriptions)
    .where(eq(pushSubscriptions.userId, userId))
    .limit(1);
  if (!any) return false;
  await getQueue('email').add('push', { userId, payload } satisfies PushJob, {
    removeOnComplete: { age: 86_400 },
  });
  return true;
}

/**
 * One event to a member: in-app row, push and email (email suppression rules still apply). Used for
 * approval results, LT edits, status changes, new enquiries.
 */
export async function tell<K extends NotificationType>(
  db: Db,
  input: {
    userId: string;
    chapterId: number;
    inApp?: InApp;
    push?: PushPayload;
    email?: { type: K; data: Notifications[K]; dedupeKey?: string };
  },
) {
  if (input.inApp) await inApp(db, [input.userId], input.inApp);
  if (input.push) await push(db, input.userId, input.push);
  if (input.email)
    return notify(db, {
      type: input.email.type,
      recipientUserId: input.userId,
      chapterId: input.chapterId,
      data: input.email.data,
      dedupeKey: input.email.dedupeKey,
    });
  return null;
}
