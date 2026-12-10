import { expect } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import mysql from 'mysql2/promise';
import sharp from 'sharp';

if (existsSync('.env.local')) process.loadEnvFile('.env.local');

const MAILPIT = 'http://localhost:8025/api/v1';

type MailSummary = { ID: string; Created: string };

/** Wait for an email to `to` that arrived after `since`, and return its text and HTML. */
export async function waitForMail(to: string, since: Date, subject = '', timeoutMs = 15_000) {
  const end = Date.now() + timeoutMs;
  while (Date.now() < end) {
    const query = `to:"${to}"${subject ? ` subject:"${subject}"` : ''}`;
    // Mailpit can drop a connection under heavy parallel load: treat that as "not yet" and retry.
    const messages = await fetch(`${MAILPIT}/search?query=${encodeURIComponent(query)}`)
      .then((r) => r.json() as Promise<{ messages: MailSummary[] }>)
      .then((d) => d.messages)
      .catch(() => [] as MailSummary[]);
    const fresh = messages.find((m) => new Date(m.Created).getTime() >= since.getTime() - 1000);
    if (fresh) {
      const msg = (await (await fetch(`${MAILPIT}/message/${fresh.ID}`)).json()) as {
        Text: string;
        HTML: string;
      };
      return msg;
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error(`No email to ${to} within ${timeoutMs} ms`);
}

export const linkIn = (text: string, path: string) => {
  const url = text.match(/https?:\/\/[^\s"<>)]+/g)?.find((u) => u.includes(path));
  if (!url) throw new Error(`No ${path} link in email`);
  return url.replace(/&amp;/g, '&');
};

export const codeIn = (text: string) => {
  const code = text.match(/\b\d{6}\b/)?.[0];
  if (!code) throw new Error('No 6-digit code in email');
  return code;
};

/** Create a member and send the invite with the real CLI command (pnpm user:invite). */
export function inviteMember(email: string, name: string, business: string, baseURL: string) {
  const q = (s: string) => JSON.stringify(s);
  try {
    execFileSync('pnpm', ['-s', 'user:invite', q(email), q(name), q(business)], {
      env: { ...process.env, BETTER_AUTH_URL: baseURL },
      shell: true,
      stdio: 'pipe',
    });
  } catch (e) {
    const err = e as { stderr?: Buffer; stdout?: Buffer };
    throw new Error(`user:invite failed:
${err.stdout?.toString() ?? ''}
${err.stderr?.toString() ?? ''}`);
  }
}

/** Connection in UTC, like the app's pool (src/db/index.ts), so NOW() matches stored times. */
async function connect() {
  const conn = await mysql.createConnection({ uri: process.env.DATABASE_URL ?? '', timezone: 'Z' });
  await conn.query("SET time_zone = '+00:00'");
  return conn;
}

/** Run SQL against the dev database the smoke server uses. */
export async function sql(query: string, params: (string | number | Date | null)[] = []) {
  const conn = await connect();
  try {
    await conn.execute(query, params);
  } finally {
    await conn.end();
  }
}

export const uniqueEmail = (label: string) =>
  `smoke-${label}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}@test.local`;

/** Clear rate-limit / lockout counters for fixture accounts so repeated runs start clean. */
export async function clearLimits(...keys: string[]) {
  const { Redis } = await import('ioredis');
  const redis = new Redis(process.env.REDIS_URL ?? 'redis://localhost:6379');
  try {
    if (keys.length) await redis.del(...keys.map((k) => `rl:${k}`));
  } finally {
    redis.disconnect();
  }
}

/** Full login, completing the authenticator step with a real TOTP code when the account has 2FA. */
export async function logIn(page: import('@playwright/test').Page, email: string, password: string) {
  const { totp } = await import('../fixtures/totp');
  const { FIXTURE_TOTP_SECRET } = await import('../fixtures/users');
  await page.goto(page.url().includes('/login') ? page.url() : '/login');
  await page.getByLabel('Email or mobile number').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Log in' }).click();
  await page.waitForURL((u) => u.pathname !== '/login');
  if (new URL(page.url()).pathname === '/login/2fa') {
    await page.getByLabel('Authenticator code').fill(totp(FIXTURE_TOTP_SECRET));
    await page.getByRole('button', { name: 'Verify and continue' }).click();
    await page.waitForURL((u) => u.pathname !== '/login/2fa');
  }
}

/** Click a form's submit button and wait for its Server Action round trip to finish. */
export async function submitAndWait(page: import('@playwright/test').Page, buttonName: string) {
  const done = page.waitForResponse(
    (r) => r.request().method() === 'POST' && r.url().includes(new URL(page.url()).pathname),
  );
  const before = page.url();
  await page.getByRole('button', { name: buttonName }).click();
  await done;
  // React applies the result (and resets the form) a moment after the response. Wait for that update:
  // the button shows its idle label again, or the page has moved on (successful submit).
  const idle = page.getByRole('button', { name: buttonName, exact: true });
  await expect
    .poll(async () => page.url() !== before || (await idle.isVisible().catch(() => false)), {
      timeout: 15_000,
    })
    .toBe(true);
}

/** Rows from the dev database the smoke server uses. */
export async function sqlRows<T>(query: string, params: (string | number)[] = []) {
  const conn = await connect();
  try {
    const [rows] = await conn.execute(query, params);
    return rows as T[];
  } finally {
    await conn.end();
  }
}

/** A brand-new member who has accepted their invite in `page` (so `page` is logged in as them). */
export async function freshMember(
  page: import('@playwright/test').Page,
  baseURL: string,
  label: string,
  password: string,
) {
  const email = uniqueEmail(label);
  const since = new Date();
  inviteMember(email, 'Fresh Member', 'Fresh Co', baseURL);
  await page.goto(linkIn((await waitForMail(email, since)).Text, '/invite/'));
  await page.getByLabel('New password').fill(password);
  await page.getByLabel('Confirm password').fill(password);
  await page.getByRole('checkbox', { name: /I agree to the privacy notice/ }).check();
  await page.getByRole('button', { name: 'Set password and continue' }).click();
  await page.waitForURL((u) => u.pathname === '/app');
  return email;
}

/** Fill every required section of a member's draft directly (the editors are covered by editor.spec). */
export async function fillRequired(email: string) {
  const [m] = await sqlRows<{ id: number; chapter_id: number }>(
    'SELECT m.id, m.chapter_id FROM members m JOIN users u ON u.id = m.user_id WHERE u.email = ?',
    [email],
  );
  const id = m?.id ?? 0;
  const key = await storeTestAvatar();
  await sqlRows(
    "INSERT INTO media (chapter_id, owner_member_id, kind, r2_key, width, alt_text, visibility) VALUES (?, ?, 'avatar', ?, 640, 'Photo', 'draft')",
    [m?.chapter_id ?? 1, id, key],
  );
  const [av] = await sqlRows<{ id: number }>('SELECT MAX(id) AS id FROM media WHERE owner_member_id = ?', [
    id,
  ]);
  await sqlRows(
    `UPDATE profiles SET avatar_media_id = ?, designation = 'Founder', tagline = 'Calm, practical homes',
       contact = ?, about_business = ?, about_member = ?, address = ?
     WHERE member_id = ? AND state = 'draft'`,
    [
      av?.id ?? 0,
      JSON.stringify({
        phones: [{ number: '+919824012345', public: true, whatsapp: true }],
        emailPublic: false,
      }),
      '<p>We design calm, practical homes for families across Vadodara since 1998.</p>',
      '<p>Architect with twenty years in practice.</p>',
      JSON.stringify({ line1: '12 Alkapuri', city: 'Vadodara' }),
      id,
    ],
  );
  const [p] = await sqlRows<{ id: number }>(
    "SELECT id FROM profiles WHERE member_id = ? AND state = 'draft'",
    [id],
  );
  const [svc] = await sqlRows<{ n: number }>('SELECT COUNT(*) AS n FROM services WHERE profile_id = ?', [
    p?.id ?? 0,
  ]);
  if (!Number(svc?.n))
    await sqlRows("INSERT INTO services (profile_id, title, position) VALUES (?, 'Interior design', 0)", [
      p?.id ?? 0,
    ]);
  return id;
}

/** A real avatar in local storage (320 + 640 variants), so pages showing it load without 404s. */
async function storeTestAvatar() {
  const key = `m/${randomUUID()}`;
  const s3 = new S3Client({
    region: 'auto',
    endpoint: process.env.R2_ENDPOINT,
    credentials: {
      accessKeyId: process.env.R2_ACCESS_KEY_ID ?? '',
      secretAccessKey: process.env.R2_SECRET_ACCESS_KEY ?? '',
    },
    forcePathStyle: true,
  });
  for (const w of [320, 640]) {
    const body = await sharp({ create: { width: w, height: w, channels: 3, background: '#1f3a8a' } })
      .webp()
      .toBuffer();
    await s3.send(
      new PutObjectCommand({
        Bucket: process.env.R2_BUCKET_MEDIA ?? 'media',
        Key: `${key}/${w}.webp`,
        Body: body,
        ContentType: 'image/webp',
      }),
    );
  }
  return key;
}
