import { eq } from 'drizzle-orm';
import { getDb } from '@/db';
import { users } from '@/db/schema';
import { findChapterForHost } from '@/server/services/chapters';
import { composeEmail } from '@/server/services/email-copy';
import { sendChapterMail } from '@/server/services/mail-delivery';
import { logDirect } from '@/server/services/notifications';

type AuthEmails = {
  invite: { name: string; invitedBy: string; link: string };
  password_reset: { name: string; link: string };
  otp: { code: string };
  new_device: { name: string; device: string; time: string; link: string };
  change_email: { name: string; link: string };
};

/**
 * Security emails (FR-NOTIF-008): the chapter's copy (editable, FR-NOTIF-012) with HTML + plain text
 * (FR-NOTIF-011). Sent inline, not queued: login codes and links must arrive at once. Better Auth only
 * sends them to active accounts (1B), which is the suppression rule for security email (FR-NOTIF-006).
 */
export async function sendAuthEmail<K extends keyof AuthEmails>(kind: K, to: string, props: AuthEmails[K]) {
  const db = getDb();
  const [u] = await db.select({ chapterId: users.chapterId }).from(users).where(eq(users.email, to));
  const chapterId = u?.chapterId ?? (await findChapterForHost(db, null)).id;
  const mail = await composeEmail(db, chapterId, kind, props);
  // Sent at once (codes and links can't wait in a queue) but logged like every other email (FR-NOTIF-009).
  try {
    const res = await sendChapterMail(db, chapterId, { to, ...mail });
    await logDirect(db, { type: kind, to, messageId: res.messageId }).catch(() => {});
    return res;
  } catch (e) {
    await logDirect(db, { type: kind, to, error: (e as Error).message }).catch(() => {});
    throw e;
  }
}
