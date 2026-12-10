import { Queue } from 'bullmq';
import { getRedis } from '../lib/redis';

/** Queues (plan/01): processors run in the separate worker process (src/worker.ts). */
export const queueNames = ['email', 'media', 'revalidate', 'system'] as const;
export type QueueName = (typeof queueNames)[number];

/** Retries with backoff by default (FR-NOTIF-010: 3 attempts, exponential). */
export const defaultJobOptions = {
  attempts: 3,
  backoff: { type: 'exponential', delay: 5_000 },
  removeOnComplete: { age: 7 * 86_400, count: 1_000 },
  removeOnFail: { age: 30 * 86_400 },
} as const;

/**
 * Key prefix per database, so a worker only sees jobs for the database it writes to
 * (the smoke run's worker and a developer's worker can share one Redis).
 */
export function queuePrefix() {
  const db = new URL(process.env.DATABASE_URL ?? 'mysql://localhost/app').pathname.slice(1);
  return `bull-${db}`;
}

const queues = new Map<QueueName, Queue>();

/** Close only the queues this process opened (scripts and tests; the web server keeps them). */
export async function closeQueues() {
  await Promise.all([...queues.values()].map((q) => q.close()));
  queues.clear();
}

export function getQueue(name: QueueName): Queue {
  let q = queues.get(name);
  if (!q) {
    q = new Queue(name, { connection: getRedis(), defaultJobOptions, prefix: queuePrefix() });
    queues.set(name, q);
  }
  return q;
}
