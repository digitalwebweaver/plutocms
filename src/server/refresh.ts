import 'server-only';
import { revalidateTag } from 'next/cache';
import { queueRevalidate, type RevalidateJob } from '@/server/services/revalidation';

/**
 * After a change public pages show (publish, status, slug, display settings): drop the cached pages now and
 * queue the follow-up job (IndexNow; Cloudflare purge in Phase 8). A queue hiccup never fails the change.
 */
export async function refreshPublic(job: Omit<RevalidateJob, 'inline'>) {
  for (const tag of job.tags) revalidateTag(tag);
  for (const id of job.memberIds ?? []) revalidateTag(`member-${id}`);
  await queueRevalidate({ ...job, inline: true }).catch((e: unknown) =>
    console.error(`[revalidate] could not queue: ${(e as Error).message}`),
  );
}
