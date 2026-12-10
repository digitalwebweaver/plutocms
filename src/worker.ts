/**
 * Worker process (plan/01): runs BullMQ processors so emails, image processing and scheduled jobs
 * never block web requests. Dev: `pnpm worker:dev`. Production (0E): same image, separate service.
 */
import { Worker, type Processor } from 'bullmq';
import { getEnv } from './lib/env';
import { createRedisConnection, getRedis, workerHeartbeatKey } from './lib/redis';
import { closeQueues, getQueue, queuePrefix, type QueueName } from './jobs/queues';
import { processEmail } from './jobs/processors/email';
import { processSystem } from './jobs/processors/system';
import { processRevalidate } from './jobs/processors/revalidate';

getEnv(); // fail fast on bad config

/** Queues get a processor as their feature lands (email 4B, media 3B, revalidate 6C). */
const processors: Partial<Record<QueueName, Processor>> = {
  system: processSystem,
  email: processEmail as Processor,
  revalidate: processRevalidate as Processor,
};

const workers = Object.entries(processors).map(([name, processor]) => {
  const w = new Worker(name, processor, {
    connection: createRedisConnection(),
    concurrency: 4,
    prefix: queuePrefix(),
  });
  w.on('failed', (job, err) =>
    console.error(`[worker] ${name}.${job?.name} ${job?.id} failed: ${err.message}`),
  );
  w.on('error', (err) => console.error(`[worker] ${name} error: ${err.message}`));
  return w;
});

// Daily jobs, 00:30 India time. Upsert: restarting the worker never duplicates the schedule.
await getQueue('system').upsertJobScheduler(
  'membership.daily',
  { pattern: '30 0 * * *', tz: 'Asia/Kolkata' },
  { name: 'membership.daily' },
);
await getQueue('system').upsertJobScheduler(
  'analytics.rollup',
  { pattern: '0 1 * * *', tz: 'Asia/Kolkata' },
  { name: 'analytics.rollup' },
);
await getQueue('system').upsertJobScheduler(
  'backup.db',
  { pattern: '0 2 * * *', tz: 'Asia/Kolkata' },
  { name: 'backup.db' },
);

// Heartbeat for the Super Admin dashboard (FR-SET-015): expires 90 s after the worker stops.
const beat = () =>
  getRedis()
    .set(workerHeartbeatKey(), new Date().toISOString(), 'EX', 90)
    .catch(() => undefined);
await beat();
const heartbeat = setInterval(() => void beat(), 30_000);

console.log(`[worker] ready: ${Object.keys(processors).join(', ')}`);

async function shutdown(signal: string) {
  console.log(`[worker] ${signal}, closing…`);
  clearInterval(heartbeat);
  await getRedis()
    .del(workerHeartbeatKey())
    .catch(() => undefined);
  await Promise.all(workers.map((w) => w.close()));
  await closeQueues();
  process.exit(0);
}
process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));
