import type { Job } from 'bullmq';
import { getDb } from '../../db';
import { runRevalidate, type RevalidateJob } from '../../server/services/revalidation';

/** `revalidate` queue (6C): refresh cached pages the worker changed, tell IndexNow. Retries with backoff. */
export async function processRevalidate(job: Job<RevalidateJob>) {
  return runRevalidate(getDb(), job.data);
}
