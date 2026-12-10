import type { Db } from '@/db';
import { open } from '@/lib/secret-box';
import { sendMail, type Delivery, type Mail } from '@/lib/mailer';
import { getGroup } from '@/server/settings';

/** The chapter's delivery settings and sender (Settings → Email delivery / Notifications; D77). */
export async function deliveryFor(db: Db, chapterId: number): Promise<{ delivery: Delivery; from: string }> {
  const [e, n] = await Promise.all([
    getGroup(db, chapterId, 'email'),
    getGroup(db, chapterId, 'notifications'),
  ]);
  const delivery: Delivery =
    e.provider === 'smtp' && e.smtpHost
      ? {
          kind: 'smtp',
          host: e.smtpHost,
          port: e.smtpPort,
          secure: e.smtpSecure,
          user: e.smtpUser,
          pass: open(e.smtpPassword),
        }
      : e.provider === 'ses' && e.sesAccessKeyId
        ? {
            kind: 'ses',
            region: e.sesRegion || 'ap-south-1',
            accessKeyId: e.sesAccessKeyId,
            secretAccessKey: open(e.sesSecretAccessKey),
          }
        : { kind: 'server' };
  // Quotes keep a name with a comma or dot from being read as two addresses.
  const from = `"${n.senderName.replace(/["\\]/g, '')}" <${n.senderEmail}>`;
  return { delivery, from };
}

/** Send one email the way the chapter's settings say. */
export async function sendChapterMail(db: Db, chapterId: number, mail: Mail) {
  const { delivery, from } = await deliveryFor(db, chapterId);
  return sendMail({ from, ...mail }, delivery);
}
