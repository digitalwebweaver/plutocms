import type { Job } from 'bullmq';
import { getDb } from '../../db';
import { getActor } from '../../server/auth/actor';
import { chapters } from '../../db/schema';
import { runBackup } from '../../server/services/backup';
import { rollupAnalytics } from '../../server/services/insights';
import { runImport, type ImportJobData } from '../../server/services/member-import';
import { syncMembershipStatus } from '../../server/services/membership';
import { sendExpiryReminders } from '../../server/services/reminders';
import { queueRevalidate } from '../../server/services/revalidation';

/** `system` queue. `ping` proves the worker pipeline end to end (0D); `members.import` is 2B; `membership.daily` is 2C. */
export async function processSystem(job: Job) {
  switch (job.name) {
    case 'ping':
      console.log(`[worker] system.ping ${job.id} processed`);
      return { pong: true, at: new Date().toISOString(), data: job.data as unknown };
    case 'members.import': {
      const data = job.data as ImportJobData;
      const db = getDb();
      // Permissions as they are now: an LT whose term ended meanwhile can't finish the import.
      const actor = await getActor(db, data.actorUserId);
      if (actor && actor.chapterId !== data.chapterId) throw new Error('Chapter mismatch');
      return runImport(db, actor, data.rows, data.invite, (done) => job.updateProgress(done));
    }
    case 'membership.daily': {
      // Status recompute (2C) and expiry reminders (4C).
      const db = getDb();
      let updated = 0;
      const reminders = [];
      for (const c of await db.select({ id: chapters.id }).from(chapters)) {
        updated += await syncMembershipStatus(db, c.id);
        reminders.push(await sendExpiryReminders(db, c.id));
      }
      // Pages hidden after the grace period (or shown again) leave the public lists now, not within the hour (D75).
      await queueRevalidate({ tags: ['member-pages', 'directory', 'chapter-home'], inline: false });
      return { updated, reminders };
    }
    case 'analytics.rollup':
      // 5D: daily counts per member/day/type; raw events older than 90 days are purged.
      return rollupAnalytics(getDb());
    case 'backup.db':
      // 7A: daily encrypted database dump + media inventory, pruned to the retention setting.
      return runBackup(getDb());
    default:
      throw new Error(`Unknown system job: ${job.name}`);
  }
}
