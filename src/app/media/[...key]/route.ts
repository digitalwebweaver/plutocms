import { Readable } from 'node:stream';
import type { NextRequest } from 'next/server';
import { getDb } from '@/db';
import { getObject } from '@/lib/r2';
import { getCurrentActor } from '@/server/auth/session';
import { mediaAccess } from '@/server/services/media';

export const dynamic = 'force-dynamic';

type Ctx = { params: Promise<{ key: string[] }> };

/** Serves stored media: `/media/m/<uuid>/<variant>.webp` or `/media/m/<uuid>.pdf`. Drafts are private. */
export async function GET(_req: NextRequest, { params }: Ctx) {
  const parts = (await params).key;
  const path = parts.join('/');
  if (!/^m\/[0-9a-f-]{36}(\/(\d{2,4}|og)\.webp|\.pdf)$/.test(path))
    return new Response('Not found', { status: 404 });
  const key = path.endsWith('.pdf') ? path : path.slice(0, path.lastIndexOf('/'));
  const access = await mediaAccess(getDb(), await getCurrentActor(), key);
  // Same answer for "missing" and "not yours", so draft keys can't be probed.
  if (!access) return new Response('Not found', { status: 404 });
  const obj = await getObject(path);
  if (!obj) return new Response('Not found', { status: 404 });
  const pdf = path.endsWith('.pdf');
  return new Response(Readable.toWeb(obj.body as Readable) as ReadableStream, {
    headers: {
      'Content-Type': pdf ? 'application/pdf' : 'image/webp',
      ...(obj.length ? { 'Content-Length': String(obj.length) } : {}),
      'Cache-Control': access.cache,
      'X-Content-Type-Options': 'nosniff',
      // PDFs open in the browser's viewer but can't run as a page of this site.
      ...(pdf
        ? { 'Content-Security-Policy': "sandbox; default-src 'none'", 'Content-Disposition': 'inline' }
        : {}),
    },
  });
}
