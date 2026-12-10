import { SendEmailCommand, SESv2Client } from '@aws-sdk/client-sesv2';
import nodemailer, { type Transporter } from 'nodemailer';
import { getEnv } from './env';

/**
 * Where email goes (D77). 'server': the server's own configuration — SMTP_URL (Mailpit locally) or SES
 * from env. 'smtp' / 'ses': what the Super Admin entered in Settings → Email delivery.
 */
export type Delivery =
  | { kind: 'server' }
  | { kind: 'smtp'; host: string; port: number; secure: boolean; user: string; pass: string }
  | { kind: 'ses'; region: string; accessKeyId: string; secretAccessKey: string };

const globalForMail = globalThis as unknown as { mailers?: Map<string, Transporter> };

function ses(region: string, accessKeyId: string, secretAccessKey: string) {
  return nodemailer.createTransport({
    SES: {
      sesClient: new SESv2Client({ region, credentials: { accessKeyId, secretAccessKey } }),
      SendEmailCommand,
    },
  });
}

function create(d: Delivery): Transporter {
  if (d.kind === 'smtp')
    return nodemailer.createTransport({
      host: d.host,
      port: d.port,
      secure: d.secure,
      auth: d.user ? { user: d.user, pass: d.pass } : undefined,
      connectionTimeout: 10_000,
    });
  if (d.kind === 'ses') return ses(d.region, d.accessKeyId, d.secretAccessKey);
  const env = getEnv();
  return env.SMTP_URL
    ? nodemailer.createTransport(env.SMTP_URL)
    : ses(env.SES_REGION, env.SES_ACCESS_KEY_ID ?? '', env.SES_SECRET_ACCESS_KEY ?? '');
}

/** One transport per configuration (a settings change gets a new one; the old stays until restart). */
export function getMailer(d: Delivery = { kind: 'server' }): Transporter {
  globalForMail.mailers ??= new Map();
  const key = JSON.stringify(d);
  let t = globalForMail.mailers.get(key);
  if (!t) globalForMail.mailers.set(key, (t = create(d)));
  return t;
}

export type Mail = {
  to: string;
  subject: string;
  text: string;
  html?: string;
  replyTo?: string;
  from?: string;
};

/**
 * Low-level send. Features don't call this directly: they go through the notifications service (4B) and
 * services/mail-delivery.ts, which apply suppression, the chapter's sender and delivery settings.
 */
export async function sendMail(mail: Mail, delivery?: Delivery) {
  const info = await getMailer(delivery).sendMail({ from: getEnv().MAIL_FROM, ...mail });
  return { messageId: info.messageId };
}
