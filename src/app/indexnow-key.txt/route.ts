import { getEnv } from '@/lib/env';

export const dynamic = 'force-dynamic';

/** IndexNow key file (keyLocation in every submission): proves the site owns the key. 404 while unset. */
export function GET() {
  const key = getEnv().INDEXNOW_KEY;
  return key
    ? new Response(key, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } })
    : new Response('Not found', { status: 404 });
}
