import { createVerify } from 'node:crypto';
import { eq, inArray } from 'drizzle-orm';
import { z } from 'zod';
import type { Db } from '@/db';
import { notificationLog, users } from '@/db/schema';

/**
 * Amazon SES feedback via SNS (FR-NOTIF-009): delivery, bounce and complaint notices update
 * notification_log; a hard bounce or complaint marks the address unreachable so nothing more is sent.
 * Every message's SNS signature is checked against Amazon's certificate before anything is trusted.
 */

export const snsMessage = z.object({
  Type: z.enum(['Notification', 'SubscriptionConfirmation', 'UnsubscribeConfirmation']),
  MessageId: z.string(),
  TopicArn: z.string(),
  Message: z.string(),
  Timestamp: z.string(),
  SignatureVersion: z.enum(['1', '2']),
  Signature: z.string(),
  SigningCertURL: z.string(),
  Subject: z.string().optional(),
  SubscribeURL: z.string().optional(),
  Token: z.string().optional(),
});
export type SnsMessage = z.infer<typeof snsMessage>;

/** Certificates and subscribe links must come from Amazon SNS itself. */
export const isSnsUrl = (url: string) => {
  try {
    const u = new URL(url);
    return u.protocol === 'https:' && /^sns\.[a-z0-9-]+\.amazonaws\.com(\.cn)?$/.test(u.hostname);
  } catch {
    return false;
  }
};

/** The exact string SNS signs (AWS docs, "Verifying the signatures of Amazon SNS messages"). */
export function stringToSign(m: SnsMessage) {
  const keys =
    m.Type === 'Notification'
      ? ['Message', 'MessageId', ...(m.Subject ? ['Subject'] : []), 'Timestamp', 'TopicArn', 'Type']
      : ['Message', 'MessageId', 'SubscribeURL', 'Timestamp', 'Token', 'TopicArn', 'Type'];
  return keys.map((k) => `${k}\n${m[k as keyof SnsMessage] ?? ''}\n`).join('');
}

const certCache = new Map<string, string>();
async function fetchCert(url: string) {
  const hit = certCache.get(url);
  if (hit) return hit;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Certificate fetch failed: ${res.status}`);
  const pem = await res.text();
  certCache.set(url, pem);
  return pem;
}

/** True when the message was signed by SNS (and, if configured, comes from our topic). */
export async function verifySns(
  m: SnsMessage,
  opts: { topicArn?: string; getCert?: (url: string) => Promise<string> } = {},
) {
  if (!isSnsUrl(m.SigningCertURL)) return false;
  if (opts.topicArn && m.TopicArn !== opts.topicArn) return false;
  const pem = await (opts.getCert ?? fetchCert)(m.SigningCertURL);
  const v = createVerify(m.SignatureVersion === '1' ? 'RSA-SHA1' : 'RSA-SHA256');
  v.update(stringToSign(m), 'utf8');
  return v.verify(pem, m.Signature, 'base64');
}

const sesEvent = z.object({
  notificationType: z.string().optional(),
  eventType: z.string().optional(),
  mail: z.object({ messageId: z.string() }),
  bounce: z
    .object({
      bounceType: z.string(),
      bouncedRecipients: z.array(z.object({ emailAddress: z.string() })).default([]),
    })
    .optional(),
  complaint: z
    .object({ complainedRecipients: z.array(z.object({ emailAddress: z.string() })).default([]) })
    .optional(),
});

/** Apply one verified SES notice. Returns what happened (for the response and tests). */
export async function applySesNotice(db: Db, message: string, now = new Date()) {
  const e = sesEvent.parse(JSON.parse(message));
  const kind = e.notificationType ?? e.eventType;
  const id = e.mail.messageId;
  if (kind === 'Delivery') {
    await db
      .update(notificationLog)
      .set({ status: 'delivered', deliveredAt: now })
      .where(eq(notificationLog.providerMessageId, id));
    return 'delivered';
  }
  if (kind === 'Bounce' && e.bounce?.bounceType !== 'Permanent') {
    // Soft bounce (mailbox full, out of office): note it, keep sending.
    await db
      .update(notificationLog)
      .set({ error: `Soft bounce (${e.bounce?.bounceType ?? 'Transient'})` })
      .where(eq(notificationLog.providerMessageId, id));
    return 'soft-bounce';
  }
  if (kind === 'Bounce' || kind === 'Complaint') {
    const addresses =
      (kind === 'Bounce' ? e.bounce?.bouncedRecipients : e.complaint?.complainedRecipients)?.map((r) =>
        r.emailAddress.toLowerCase(),
      ) ?? [];
    await db
      .update(notificationLog)
      .set({
        status: 'bounced',
        error:
          kind === 'Complaint' ? 'Marked as spam by the recipient' : 'Hard bounce: address not reachable',
      })
      .where(eq(notificationLog.providerMessageId, id));
    if (addresses.length)
      await db.update(users).set({ emailBouncedAt: now }).where(inArray(users.email, addresses));
    return kind === 'Complaint' ? 'complaint' : 'bounced';
  }
  return 'ignored';
}
