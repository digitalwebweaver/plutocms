import { spawn } from 'node:child_process';
import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from 'node:crypto';
import { gunzipSync, gzipSync } from 'node:zlib';
import { ListObjectsV2Command, PutObjectCommand } from '@aws-sdk/client-s3';
import type { Db } from '@/db';
import { chapters } from '@/db/schema';
import { getEnv } from '@/lib/env';
import { deletePrefix, ensureBucket, getObject, getS3 } from '@/lib/r2';
import { getRedis, lastBackupKey } from '@/lib/redis';
import { getSetting } from '@/server/settings';

/**
 * Daily backup (NFR-AVAIL-002, FR-SET-011): mysqldump → gzip → AES-256-GCM → backups bucket, plus an
 * inventory of the media bucket. Old backups past the retention setting are deleted.
 * ponytail: whole dump held in memory; fine for one chapter (a few MB). Stream with lib-storage past ~500 MB.
 */

const MAGIC = Buffer.from('LVBK1');

function key() {
  const secret = process.env.BACKUP_ENCRYPTION_KEY;
  if (!secret || secret.length < 32) throw new Error('BACKUP_ENCRYPTION_KEY is not set (32+ characters)');
  return Buffer.from(hkdfSync('sha256', secret, 'plutocms', 'backups', 32));
}

/** gzip + encrypt. Layout: MAGIC | iv(12) | tag(16) | ciphertext. */
export function sealBackup(plain: Buffer) {
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', key(), iv);
  const body = Buffer.concat([c.update(gzipSync(plain)), c.final()]);
  return Buffer.concat([MAGIC, iv, c.getAuthTag(), body]);
}

export function openBackup(sealed: Buffer) {
  if (!sealed.subarray(0, MAGIC.length).equals(MAGIC)) throw new Error('Not an LVB Pluto backup file');
  const at = MAGIC.length;
  const d = createDecipheriv('aes-256-gcm', key(), sealed.subarray(at, at + 12));
  d.setAuthTag(sealed.subarray(at + 12, at + 28));
  return gunzipSync(Buffer.concat([d.update(sealed.subarray(at + 28)), d.final()]));
}

/** Connection details for the mysql command-line tools (password via MYSQL_PWD, never argv). */
export function mysqlArgs(url = getEnv().DATABASE_URL) {
  const u = new URL(url);
  return {
    database: u.pathname.slice(1),
    args: ['-h', u.hostname, '-P', u.port || '3306', '-u', decodeURIComponent(u.username)],
    env: { ...process.env, MYSQL_PWD: decodeURIComponent(u.password) },
  };
}

/** Run a mysql tool; resolves with stdout. */
export function runTool(bin: string, args: string[], env: NodeJS.ProcessEnv, stdin?: Buffer) {
  return new Promise<Buffer>((resolve, reject) => {
    const p = spawn(bin, args, { env, windowsHide: true });
    const out: Buffer[] = [];
    const err: Buffer[] = [];
    p.stdout.on('data', (b: Buffer) => out.push(b));
    p.stderr.on('data', (b: Buffer) => err.push(b));
    p.on('error', reject);
    p.on('close', (code) =>
      code === 0
        ? resolve(Buffer.concat(out))
        : reject(new Error(`${bin} exited ${code}: ${Buffer.concat(err).toString().trim().slice(0, 500)}`)),
    );
    p.stdin.end(stdin);
  });
}

async function mediaInventory() {
  const bucket = getEnv().R2_BUCKET_MEDIA;
  const objects: { key: string; size: number; modified?: string }[] = [];
  let token: string | undefined;
  do {
    const page = await getS3().send(new ListObjectsV2Command({ Bucket: bucket, ContinuationToken: token }));
    for (const o of page.Contents ?? [])
      if (o.Key) objects.push({ key: o.Key, size: o.Size ?? 0, modified: o.LastModified?.toISOString() });
    token = page.IsTruncated ? page.NextContinuationToken : undefined;
  } while (token);
  return { bucket, objects };
}

const stamp = (d: Date) => d.toISOString().replace(/[:.]/g, '-');

export async function runBackup(db: Db, now = new Date()) {
  const env = getEnv();
  const bucket = env.R2_BUCKET_BACKUPS;
  await ensureBucket(bucket).catch(() => undefined); // R2: created in the dashboard
  const { database, args, env: toolEnv } = mysqlArgs();
  const dump = await runTool(
    process.env.MYSQLDUMP_PATH || 'mysqldump',
    [
      ...args,
      '--single-transaction',
      '--routines',
      '--triggers',
      '--hex-blob',
      '--default-character-set=utf8mb4',
      database,
    ],
    toolEnv,
  );
  if (!dump.includes(Buffer.from('CREATE TABLE'))) throw new Error('mysqldump produced no tables');
  const key = `db/${database}/${stamp(now)}.sql.gz.enc`;
  const inv = `media-inventory/${database}/${stamp(now)}.json.gz.enc`;
  const put = (Key: string, Body: Buffer) =>
    getS3().send(
      new PutObjectCommand({ Bucket: bucket, Key, Body, ContentType: 'application/octet-stream' }),
    );
  await put(key, sealBackup(dump));
  await put(inv, sealBackup(Buffer.from(JSON.stringify(await mediaInventory()))));

  // Retention: the setting of the (first) chapter on this database.
  const [c] = await db.select({ id: chapters.id }).from(chapters).limit(1);
  const days = c ? await getSetting(db, c.id, 'data', 'backupRetentionDays') : 30;
  const pruned = await pruneBackups(database, now.getTime() - Number(days) * 86_400_000);

  await getRedis().set(lastBackupKey(), now.toISOString());
  return { key, bytes: dump.length, pruned };
}

/** Delete backups (and inventories) of this database older than `before` (ms). */
export async function pruneBackups(database: string, before: number) {
  const bucket = getEnv().R2_BUCKET_BACKUPS;
  let pruned = 0;
  for (const prefix of [`db/${database}/`, `media-inventory/${database}/`]) {
    for (const o of await listBackups(prefix))
      if (o.modified < before) pruned += await deletePrefix(o.key, bucket);
  }
  return pruned;
}

export async function listBackups(prefix: string) {
  const out: { key: string; size: number; modified: number }[] = [];
  let token: string | undefined;
  do {
    const page = await getS3().send(
      new ListObjectsV2Command({
        Bucket: getEnv().R2_BUCKET_BACKUPS,
        Prefix: prefix,
        ContinuationToken: token,
      }),
    );
    for (const o of page.Contents ?? [])
      if (o.Key) out.push({ key: o.Key, size: o.Size ?? 0, modified: o.LastModified?.getTime() ?? 0 });
    token = page.IsTruncated ? page.NextContinuationToken : undefined;
  } while (token);
  return out.sort((a, b) => a.modified - b.modified);
}

/** Download + decrypt one backup to SQL text. */
export async function fetchBackup(key: string) {
  const obj = await getObject(key, getEnv().R2_BUCKET_BACKUPS);
  if (!obj) throw new Error(`No backup at ${key}`);
  const body = Buffer.from(
    await (obj.body as { transformToByteArray(): Promise<Uint8Array> }).transformToByteArray(),
  );
  return openBackup(body);
}
