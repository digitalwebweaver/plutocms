import { revalidateTag } from 'next/cache';
import { z } from 'zod';
import { tokenMatches } from '@/server/services/revalidation';

export const dynamic = 'force-dynamic';

const body = z.object({ tags: z.array(z.string().regex(/^[a-z0-9-]{1,60}$/)).max(50) });

/** The worker asks the web app to drop cached pages (6C). Only with the shared token. */
export async function POST(req: Request) {
  if (!tokenMatches(req.headers.get('x-revalidate-token'))) return new Response('Forbidden', { status: 403 });
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return new Response('Bad request', { status: 400 });
  for (const tag of parsed.data.tags) revalidateTag(tag);
  return Response.json({ revalidated: parsed.data.tags.length });
}
