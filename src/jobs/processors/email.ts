import type { Job } from 'bullmq';
import { getDb } from '../../db';
import { deliver, type EmailJob, type PushJob } from '../../server/services/notifications';
import { deliverPush } from '../../server/services/push';
import { fanOutAnnouncement, type AnnouncementBatch } from '../../server/services/announcements';

/**
 * `email` queue (FR-NOTIF-010): emails (3 attempts, exponential backoff), push notifications, and
 * announcement fan-out batches.
 */
export async function processEmail(job: Job) {
  if (job.name === 'push') return deliverPush(getDb(), job.data as PushJob);
  if (job.name === 'announcement.batch') return fanOutAnnouncement(getDb(), job.data as AnnouncementBatch);
  const data = job.data as EmailJob;
  await deliver(getDb(), data, { made: job.attemptsMade, max: job.opts.attempts ?? 1 });
  return { logId: data.logId };
}
