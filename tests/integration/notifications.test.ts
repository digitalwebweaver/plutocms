/** 4B acceptance: notify → log + queue, suppression, delivery, failures, SES feedback (FR-NOTIF-002/006/009/010/011). */
import { createSign, generateKeyPairSync, randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import { createDb } from '../../src/db';
import { members, notificationLog, users } from '../../src/db/schema';
import { seedBase } from '../../src/db/seed';
import { closeQueues } from '../../src/jobs/queues';
import { insertMember } from '../../src/server/services/members';
import { buildEmail, deliver, notify, type EmailJob } from '../../src/server/services/notifications';
import {
  applySesNotice,
  stringToSign,
  verifySns,
  type SnsMessage,
} from '../../src/server/services/ses-webhook';

const db = createDb(inject('dbUrl'));
let chapterId = 0;
const data = {
  memberFirst: 'Riya',
  enquirerName: 'Rakesh Mehta',
  phone: '+919824012345',
  email: 'rakesh@mehta.in',
  service: 'Office design',
  message: 'Please call me about a new office.',
  time: '9 Dec 2026, 5:06 pm',
  pageUrl: 'https://lvbpluto.com/shah-interiors',
  inboxUrl: 'http://localhost:3005/app/enquiries/1',
};

async function person() {
  const email = `n-${randomUUID()}@test.local`;
  const { userId, memberId } = await insertMember(db, {
    chapterId,
    name: 'Riya Shah',
    email,
    businessName: 'Shah Co',
  });
  await db.update(users).set({ status: 'active' }).where(eq(users.id, userId));
  return { userId, memberId, email };
}
const logRow = async (id: number) =>
  (await db.select().from(notificationLog).where(eq(notificationLog.id, id)))[0];

beforeAll(async () => {
  ({ chapterId } = await seedBase(db, {
    chapterDomain: 'notify.lvbpluto.local',
    superAdminEmail: 'owner-notify@test.local',
  }));
});
afterAll(async () => {
  await closeQueues();
  await db.$client.end();
});

describe('notify (suppression decided centrally)', () => {
  it('active member → queued; the built email has the details, buttons and a plain-text part', async () => {
    const m = await person();
    const res = await notify(db, { type: 'enquiry', recipientUserId: m.userId, chapterId, data });
    expect(res.status).toBe('queued');
    expect(await logRow(res.logId)).toMatchObject({ type: 'enquiry', status: 'queued', toEmail: m.email });
    const mail = await buildEmail(db, { logId: res.logId, type: 'enquiry', to: m.email, chapterId, data });
    expect(mail.subject).toBe('New enquiry from Rakesh Mehta');
    for (const s of [
      'Rakesh Mehta',
      '+91 98240 12345',
      'Please call me about a new office.',
      'https://lvbpluto.com/shah-interiors',
      '9 Dec 2026, 5:06 pm',
    ])
      expect(mail.html).toContain(s);
    expect(mail.html).toContain('https://wa.me/919824012345');
    expect(mail.html).toContain('mailto:rakesh@mehta.in');
    expect(mail.text).toContain('Please call me about a new office.');
    expect(mail.text).not.toContain('<');
  });

  it('suspended or deactivated member → nothing queued, log says suppressed', async () => {
    const m = await person();
    await db.update(members).set({ status: 'suspended' }).where(eq(members.id, m.memberId));
    const res = await notify(db, { type: 'enquiry', recipientUserId: m.userId, chapterId, data });
    expect(res.status).toBe('suppressed');
    expect(await logRow(res.logId)).toMatchObject({ status: 'suppressed', error: 'Recipient is suspended' });
  });

  it('an address that bounced → suppressed', async () => {
    const m = await person();
    await db.update(users).set({ emailBouncedAt: new Date() }).where(eq(users.id, m.userId));
    expect((await notify(db, { type: 'enquiry', recipientUserId: m.userId, chapterId, data })).status).toBe(
      'suppressed',
    );
  });
});

describe('deliver (worker)', () => {
  it('sends through SMTP (Mailpit) and records the message id', async () => {
    const m = await person();
    const { logId } = await notify(db, { type: 'enquiry', recipientUserId: m.userId, chapterId, data });
    await deliver(db, { logId, type: 'enquiry', to: m.email, chapterId, data }, { made: 0, max: 3 });
    const row = await logRow(logId);
    expect(row).toMatchObject({ status: 'sent' });
    expect(row?.providerMessageId).toBeTruthy();
    expect(row?.sentAt).toBeInstanceOf(Date);
  });

  it('a failing send stays queued until the last attempt, then is logged as failed', async () => {
    const m = await person();
    const { logId } = await notify(db, { type: 'enquiry', recipientUserId: m.userId, chapterId, data });
    const broken = { logId, type: 'nope', to: m.email, chapterId, data } as unknown as EmailJob;
    await expect(deliver(db, broken, { made: 0, max: 3 })).rejects.toThrow();
    expect((await logRow(logId))?.status).toBe('queued');
    await expect(deliver(db, broken, { made: 2, max: 3 })).rejects.toThrow();
    const row = await logRow(logId);
    expect(row?.status).toBe('failed');
    expect(row?.error).toMatch(/^Attempt 3\/3: /);
  });
});

describe('SES feedback (SNS)', () => {
  const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const pub = publicKey.export({ type: 'spki', format: 'pem' }).toString();
  const signed = (message: object): SnsMessage => {
    const m: SnsMessage = {
      Type: 'Notification',
      MessageId: randomUUID(),
      TopicArn: 'arn:aws:sns:ap-south-1:123:ses-feedback',
      Message: JSON.stringify(message),
      Timestamp: new Date().toISOString(),
      SignatureVersion: '2',
      Signature: '',
      SigningCertURL: 'https://sns.ap-south-1.amazonaws.com/SimpleNotificationService-abc.pem',
    };
    m.Signature = createSign('RSA-SHA256').update(stringToSign(m)).sign(privateKey, 'base64');
    return m;
  };

  it('accepts a correctly signed message; rejects tampering, foreign certs and other topics', async () => {
    const getCert = async () => pub;
    const m = signed({ notificationType: 'Delivery', mail: { messageId: 'x' } });
    expect(await verifySns(m, { getCert })).toBe(true);
    expect(await verifySns({ ...m, Message: '{"evil":1}' }, { getCert })).toBe(false);
    expect(await verifySns({ ...m, SigningCertURL: 'https://evil.example/cert.pem' }, { getCert })).toBe(
      false,
    );
    expect(await verifySns(m, { getCert, topicArn: 'arn:aws:sns:ap-south-1:123:other' })).toBe(false);
  });

  it('hard bounce → log bounced and the member flagged; delivery → delivered; soft bounce → still sendable', async () => {
    const m = await person();
    const { logId } = await notify(db, { type: 'enquiry', recipientUserId: m.userId, chapterId, data });
    await db
      .update(notificationLog)
      .set({ status: 'sent', providerMessageId: `msg-${logId}` })
      .where(eq(notificationLog.id, logId));

    expect(
      await applySesNotice(
        db,
        JSON.stringify({
          notificationType: 'Bounce',
          mail: { messageId: `msg-${logId}` },
          bounce: { bounceType: 'Transient', bouncedRecipients: [{ emailAddress: m.email }] },
        }),
      ),
    ).toBe('soft-bounce');
    expect((await db.select().from(users).where(eq(users.id, m.userId)))[0]?.emailBouncedAt).toBeNull();

    expect(
      await applySesNotice(
        db,
        JSON.stringify({
          notificationType: 'Bounce',
          mail: { messageId: `msg-${logId}` },
          bounce: { bounceType: 'Permanent', bouncedRecipients: [{ emailAddress: m.email.toUpperCase() }] },
        }),
      ),
    ).toBe('bounced');
    expect((await logRow(logId))?.status).toBe('bounced');
    expect((await db.select().from(users).where(eq(users.id, m.userId)))[0]?.emailBouncedAt).toBeInstanceOf(
      Date,
    );

    const other = await person();
    const second = await notify(db, { type: 'enquiry', recipientUserId: other.userId, chapterId, data });
    await db
      .update(notificationLog)
      .set({ providerMessageId: `msg-${second.logId}` })
      .where(eq(notificationLog.id, second.logId));
    expect(
      await applySesNotice(
        db,
        JSON.stringify({ eventType: 'Delivery', mail: { messageId: `msg-${second.logId}` } }),
      ),
    ).toBe('delivered');
    expect((await logRow(second.logId))?.status).toBe('delivered');
  });
});
