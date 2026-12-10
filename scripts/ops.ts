/**
 * Small operational commands (0D):
 *   pnpm mail:test [to]          send a test email (Mailpit locally: http://localhost:8025)
 *   pnpm job:run <queue>.<name>  enqueue a job and wait for the worker to finish it (e.g. system.ping)
 *   pnpm storage:init            create the media and backups buckets on the local S3 server
 *   pnpm user:invite <email> "<name>" "<business>"   create a member and email an invite (Mailpit locally)
 *   pnpm backup:run              take a backup now (the worker does it daily at 02:00 IST)
 *   pnpm backup:list             list backups of this database
 *   pnpm backup:restore <key|latest> <new_db>   restore into a NEW database (docs/runbooks/restore.md)
 */
import { QueueEvents } from 'bullmq';
import { closeDb, createDb } from '../src/db';
import { findChapterForHost } from '../src/server/services/chapters';
import { sendInvite } from '../src/server/services/invites';
import { insertMember } from '../src/server/services/members';
import { closeQueues, getQueue, queueNames, queuePrefix, type QueueName } from '../src/jobs/queues';
import { getEnv } from '../src/lib/env';
import { sendMail } from '../src/lib/mailer';
import { ensureBucket } from '../src/lib/r2';
import { createRedisConnection, getRedis } from '../src/lib/redis';
import { fetchBackup, listBackups, mysqlArgs, runBackup, runTool } from '../src/server/services/backup';

const [command, arg] = process.argv.slice(2);
const env = getEnv();

async function mailTest() {
  const to = arg ?? process.env.SUPER_ADMIN_EMAIL ?? 'test@example.com';
  const { messageId } = await sendMail({
    to,
    subject: 'LVB Pluto test email',
    text: `This is a test email from the LVB Pluto CMS, sent ${new Date().toISOString()}.`,
  });
  console.log(`Sent to ${to} (${messageId})${env.SMTP_URL ? ' — open http://localhost:8025' : ''}`);
}

async function jobRun() {
  const [queue, ...rest] = (arg ?? '').split('.');
  const name = rest.join('.');
  if (!queue || !name || !queueNames.includes(queue as QueueName)) {
    throw new Error(`Usage: pnpm job:run <${queueNames.join('|')}>.<job>  e.g. system.ping`);
  }
  // BullMQ never closes connections it is given, so keep a handle and close it ourselves.
  const connection = createRedisConnection();
  const events = new QueueEvents(queue, { connection, prefix: queuePrefix() });
  await events.waitUntilReady();
  const job = await getQueue(queue as QueueName).add(name, { from: 'job:run' }, { attempts: 1 });
  console.log(`Enqueued ${queue}.${name} (${job.id}); waiting for the worker…`);
  try {
    const result: unknown = await job.waitUntilFinished(events, 30_000);
    console.log('Done:', JSON.stringify(result));
  } finally {
    await events.close();
    await connection.quit();
  }
}

async function storageInit() {
  for (const bucket of [env.R2_BUCKET_MEDIA, env.R2_BUCKET_BACKUPS]) {
    await ensureBucket(bucket);
    console.log(`Bucket ready: ${bucket}`);
  }
}

async function userInvite() {
  const [, email, name, business] = process.argv.slice(2); // [command, email, name, business]
  if (!email?.includes('@') || !name || !business) {
    throw new Error('Usage: pnpm user:invite <email> "<full name>" "<business name>"');
  }
  const db = createDb(env.DATABASE_URL);
  try {
    const chapter = await findChapterForHost(db, null);
    const { userId } = await insertMember(db, { chapterId: chapter.id, name, email, businessName: business });
    const { url, expiresAt } = await sendInvite(db, { userId });
    console.log(`Invited ${email} (expires ${expiresAt.toISOString()})`);
    // Local dev convenience only: the link is in the email (Mailpit) as well.
    if (env.SMTP_URL) console.log(`Link: ${url}`);
  } finally {
    await db.$client.end();
  }
}

async function backupRun() {
  const db = createDb(env.DATABASE_URL);
  try {
    const r = await runBackup(db);
    console.log(
      `Backup stored: ${r.key} (${(r.bytes / 1024).toFixed(0)} KB of SQL; ${r.pruned} old file(s) pruned)`,
    );
  } finally {
    await db.$client.end();
  }
}

async function backupList() {
  const { database } = mysqlArgs();
  for (const b of await listBackups(`db/${database}/`))
    console.log(
      `${new Date(b.modified).toISOString()}  ${(b.size / 1024).toFixed(0).padStart(6)} KB  ${b.key}`,
    );
}

/** Restore into a NEW database, never over a live one; then point DATABASE_URL at it. */
async function backupRestore() {
  const [, which, target] = process.argv.slice(2);
  if (!which || !target || !/^[A-Za-z0-9_]{1,64}$/.test(target))
    throw new Error('Usage: pnpm backup:restore <key|latest> <new_database_name>');
  const { database, args, env: toolEnv } = mysqlArgs();
  if (target === database) throw new Error('Restore into a new database, not the one in DATABASE_URL.');
  const key = which === 'latest' ? (await listBackups(`db/${database}/`)).at(-1)?.key : which;
  if (!key) throw new Error('No backups found.');
  const mysql = process.env.MYSQL_PATH || 'mysql';
  const exists = await runTool(mysql, [...args, '-N', '-e', `SHOW DATABASES LIKE '${target}'`], toolEnv);
  if (exists.toString().trim()) throw new Error(`Database ${target} already exists: pick a new name.`);
  console.log(`Downloading and decrypting ${key}…`);
  const sql = await fetchBackup(key);
  await runTool(
    mysql,
    [...args, '-e', `CREATE DATABASE \`${target}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`],
    toolEnv,
  );
  await runTool(mysql, [...args, '--default-character-set=utf8mb4', target], toolEnv, sql);
  const count = await runTool(mysql, [...args, '-N', '-e', 'SELECT COUNT(*) FROM members', target], toolEnv);
  console.log(
    `Restored into ${target}: ${count.toString().trim()} member rows. Next: docs/runbooks/restore.md step 4.`,
  );
}

const commands: Record<string, () => Promise<void>> = {
  'backup:run': backupRun,
  'backup:list': backupList,
  'backup:restore': backupRestore,
  'mail:test': mailTest,
  'job:run': jobRun,
  'storage:init': storageInit,
  'user:invite': userInvite,
};

const run = command ? commands[command] : undefined;
if (!run) throw new Error(`Unknown command. Use one of: ${Object.keys(commands).join(', ')}`);

try {
  await run();
} finally {
  await closeQueues();
  // Security emails log through the shared pool (getDb): close it or the process never exits.
  await closeDb();
  await getRedis()
    .quit()
    .catch(() => undefined);
}
