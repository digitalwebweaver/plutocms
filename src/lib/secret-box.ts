import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from 'node:crypto';

/**
 * Secrets the Super Admin types into settings (SMTP password, SES secret key; D77) are stored encrypted:
 * AES-256-GCM with a key derived from BETTER_AUTH_SECRET, so the database alone never reveals them.
 * Rotating BETTER_AUTH_SECRET means re-entering these secrets (the settings screen says so).
 */
const PREFIX = 'enc:v1:';

function key() {
  const secret = process.env.BETTER_AUTH_SECRET;
  if (!secret) throw new Error('BETTER_AUTH_SECRET is not set');
  return Buffer.from(hkdfSync('sha256', secret, 'plutocms', 'settings-secrets', 32));
}

export function seal(plain: string): string {
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', key(), iv);
  const body = Buffer.concat([c.update(plain, 'utf8'), c.final()]);
  return PREFIX + Buffer.concat([iv, c.getAuthTag(), body]).toString('base64url');
}

/** Empty string for nothing stored, or for a value sealed with another key (secret rotated). */
export function open(sealed: string): string {
  if (!sealed.startsWith(PREFIX)) return '';
  try {
    const raw = Buffer.from(sealed.slice(PREFIX.length), 'base64url');
    const d = createDecipheriv('aes-256-gcm', key(), raw.subarray(0, 12));
    d.setAuthTag(raw.subarray(12, 28));
    return Buffer.concat([d.update(raw.subarray(28)), d.final()]).toString('utf8');
  } catch {
    return '';
  }
}
