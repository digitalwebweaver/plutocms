/**
 * 0D acceptance against the real local services (pnpm services:start):
 * worker processes a job, signed upload lands in storage, email arrives in Mailpit.
 */
import { randomUUID } from 'node:crypto';
import { DeleteObjectCommand, HeadObjectCommand } from '@aws-sdk/client-s3';
import { Queue, QueueEvents, Worker } from 'bullmq';
import { afterAll, describe, expect, it } from 'vitest';
import { processSystem } from '../../src/jobs/processors/system';
import { getEnv } from '../../src/lib/env';
import { sendMail } from '../../src/lib/mailer';
import { createUploadUrl, ensureBucket, getS3, randomKey } from '../../src/lib/r2';
import { createRedisConnection } from '../../src/lib/redis';

const env = getEnv();

describe('worker', () => {
  // Own queue name so a running dev worker can't take the job.
  const name = `test-system-${randomUUID()}`;
  // BullMQ never closes connections it is given: keep handles and quit them after the tests.
  const conns = [createRedisConnection(), createRedisConnection(), createRedisConnection()] as const;
  const queue = new Queue(name, { connection: conns[0] });
  const events = new QueueEvents(name, { connection: conns[1] });
  const worker = new Worker(name, processSystem, { connection: conns[2] });
  afterAll(async () => {
    await worker.close();
    await events.close();
    await queue.obliterate({ force: true });
    await queue.close();
    await Promise.all(conns.map((c) => c.quit()));
  });

  it('processes an enqueued job', async () => {
    await events.waitUntilReady();
    const job = await queue.add('ping', { n: 1 });
    const result = (await job.waitUntilFinished(events, 15_000)) as { pong: boolean };
    expect(result.pong).toBe(true);
  });
});

describe('storage (R2 / local S3)', () => {
  it('accepts an upload through a signed URL', async () => {
    await ensureBucket(env.R2_BUCKET_MEDIA);
    const key = randomKey('test/uploads', '.txt');
    const { url } = await createUploadUrl({ key, contentType: 'text/plain' });
    const body = `hello ${randomUUID()}`;
    const res = await fetch(url, { method: 'PUT', body, headers: { 'Content-Type': 'text/plain' } });
    expect(res.status).toBe(200);
    const head = await getS3().send(new HeadObjectCommand({ Bucket: env.R2_BUCKET_MEDIA, Key: key }));
    expect(head.ContentLength).toBe(Buffer.byteLength(body));
    await getS3().send(new DeleteObjectCommand({ Bucket: env.R2_BUCKET_MEDIA, Key: key }));
  });

  it('rejects an upload once the signature is tampered with', async () => {
    const { url } = await createUploadUrl({ key: randomKey('test/uploads'), contentType: 'text/plain' });
    const tampered = url.replace(/X-Amz-Signature=[0-9a-f]{4}/, 'X-Amz-Signature=0000');
    const res = await fetch(tampered, {
      method: 'PUT',
      body: 'x',
      headers: { 'Content-Type': 'text/plain' },
    });
    expect(res.status).toBe(403);
  });
});

describe('email', () => {
  it.runIf(!!env.SMTP_URL)('delivers to Mailpit', async () => {
    const subject = `Integration ${randomUUID()}`;
    await sendMail({ to: 'int-test@example.com', subject, text: 'Mailpit delivery check' });
    const search = `http://localhost:8025/api/v1/search?query=${encodeURIComponent(`subject:"${subject}"`)}`;
    let found = 0;
    for (let i = 0; i < 20 && !found; i++) {
      const data = (await (await fetch(search)).json()) as { messages_count: number };
      found = data.messages_count;
      if (!found) await new Promise((r) => setTimeout(r, 250));
    }
    expect(found).toBe(1);
  });
});
