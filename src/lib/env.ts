import { z } from 'zod';

/**
 * Server environment, validated once (NFR-SEC-007). The app fails fast at boot
 * (src/instrumentation.ts) instead of failing later on first use.
 * Variables for later phases (IndexNow, Sentry, VAPID) are optional until then.
 */
const schema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    DATABASE_URL: z.url({ protocol: /^mysql$/ }),
    REDIS_URL: z.url({ protocol: /^rediss?$/ }),
    BETTER_AUTH_SECRET: z.string().min(32, 'BETTER_AUTH_SECRET must be at least 32 characters'),
    BETTER_AUTH_URL: z.url(),
    /** Extra origins allowed to call auth, comma-separated (e.g. http://192.168.1.20:3005 for phone testing). */
    TRUSTED_ORIGINS: z.string().optional(),

    // Object storage: Cloudflare R2 in production, any S3-compatible server locally.
    R2_ACCOUNT_ID: z.string().optional(),
    R2_ENDPOINT: z.url().optional(),
    R2_ACCESS_KEY_ID: z.string().min(1),
    R2_SECRET_ACCESS_KEY: z.string().min(1),
    R2_BUCKET_MEDIA: z.string().min(1),
    R2_BUCKET_BACKUPS: z.string().min(1),
    R2_PUBLIC_URL: z.url(),

    /** ClamAV daemon for PDF uploads (NFR-SEC-006). Without it PDF uploads are refused, unless skipping is set. */
    CLAMAV_HOST: z.string().optional(),
    CLAMAV_PORT: z.coerce.number().int().default(3310),
    /** Local development only: accept PDFs without a virus scan. Never set in production. */
    UPLOADS_SKIP_PDF_SCAN: z.enum(['1']).optional(),

    // Email: SMTP (Mailpit) when SMTP_URL is set, otherwise Amazon SES.
    SMTP_URL: z.url({ protocol: /^smtps?$/ }).optional(),
    SES_REGION: z.string().default('ap-south-1'),
    SES_ACCESS_KEY_ID: z.string().optional(),
    SES_SECRET_ACCESS_KEY: z.string().optional(),
    MAIL_FROM: z.string().min(3),
    /** SNS topic that carries SES bounces/complaints (Phase 8); when set, other topics are refused. */
    SES_SNS_TOPIC_ARN: z.string().optional(),

    /** Encrypts backups (7A). Keep a copy outside the server: without it no backup can be restored. */
    BACKUP_ENCRYPTION_KEY: z.string().min(32).optional(),
    /** mysqldump / mysql binaries for backup and restore (default: on PATH). */
    MYSQLDUMP_PATH: z.string().optional(),
    MYSQL_PATH: z.string().optional(),

    CLOUDFLARE_ZONE_ID: z.string().optional(),
    CLOUDFLARE_API_TOKEN: z.string().optional(),
    /** IndexNow (FR-SEO-010): off until a key is set (Phase 8, real domain). The key is served at /indexnow-key.txt. */
    INDEXNOW_KEY: z
      .string()
      .regex(/^[a-zA-Z0-9-]{8,128}$/)
      .optional(),
    /** Tests point this at a fake server; default api.indexnow.org. */
    INDEXNOW_ENDPOINT: z.url().optional(),
    SENTRY_DSN: z.string().optional(),
    VAPID_PUBLIC_KEY: z.string().optional(),
    VAPID_PRIVATE_KEY: z.string().optional(),
    /** Contact for push services (mailto: or https:). */
    VAPID_SUBJECT: z.string().default('mailto:no-reply@lvbpluto.com'),
  })
  .refine((e) => e.R2_ENDPOINT || e.R2_ACCOUNT_ID, {
    message: 'Set R2_ENDPOINT (local S3 server) or R2_ACCOUNT_ID (Cloudflare R2)',
    path: ['R2_ENDPOINT'],
  })
  .refine((e) => e.SMTP_URL || (e.SES_ACCESS_KEY_ID && e.SES_SECRET_ACCESS_KEY), {
    message: 'Set SMTP_URL (local) or SES_ACCESS_KEY_ID + SES_SECRET_ACCESS_KEY',
    path: ['SMTP_URL'],
  });

export type Env = z.infer<typeof schema>;

let cached: Env | undefined;

/** Validated env. Throws one readable error listing every problem. */
export function getEnv(source: NodeJS.ProcessEnv = process.env): Env {
  if (cached && source === process.env) return cached;
  // `KEY=` in an env file means "not set", not an empty value.
  const cleaned = Object.fromEntries(Object.entries(source).filter(([, v]) => v !== ''));
  const parsed = schema.safeParse(cleaned);
  if (!parsed.success) {
    const lines = parsed.error.issues.map((i) => `  - ${i.path.join('.') || 'env'}: ${i.message}`);
    throw new Error(`Invalid environment variables:\n${lines.join('\n')}`);
  }
  if (source === process.env) cached = parsed.data;
  return parsed.data;
}
