import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { getDb } from '@/db';
import { hit } from '@/lib/rate-limit';
import { getCurrentActor } from '@/server/auth/session';
import { ForbiddenError } from '@/server/rbac/require';
import { MAX_PDF_BYTES, MediaError, uploadImage, uploadPdf } from '@/server/services/media';

export const dynamic = 'force-dynamic';

const json = (status: number, body: object) => NextResponse.json(body, { status });

/**
 * Upload one file (multipart: file + meta JSON). Images → re-encoded WebP variants; PDFs → scanned.
 * Same-origin only (the session cookie is SameSite=Lax and the CSP limits form-action/connect-src).
 */
export async function POST(req: NextRequest) {
  // Refuse oversized bodies before reading them.
  if (Number(req.headers.get('content-length') ?? 0) > MAX_PDF_BYTES + 64 * 1024)
    return json(413, { error: 'The file is too large.' });
  const actor = await getCurrentActor();
  if (!actor) return json(401, { error: 'Log in again to upload.' });
  if (!(await hit(`upload:${actor.userId}`, 120, 3600)).allowed)
    return json(429, { error: 'Too many uploads. Try again in a while.' });

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return json(400, { error: 'The upload was interrupted. Try again.' });
  }
  const file = form.get('file');
  if (!(file instanceof File) || !file.size) return json(400, { error: 'Choose a file.' });
  let meta: unknown;
  try {
    meta = JSON.parse(String(form.get('meta') ?? '{}'));
  } catch {
    return json(400, { error: 'Bad request.' });
  }
  const bytes = new Uint8Array(await file.arrayBuffer());
  const isPdf = (meta as { kind?: string }).kind === 'pdf';
  try {
    const db = getDb();
    const res = isPdf ? await uploadPdf(db, actor, bytes, meta) : await uploadImage(db, actor, bytes, meta);
    return json(201, res);
  } catch (e) {
    if (e instanceof MediaError) return json(422, { error: e.message });
    if (e instanceof ForbiddenError) return json(403, { error: 'You can’t upload to this page.' });
    if (e instanceof z.ZodError) return json(400, { error: e.issues[0]?.message ?? 'Bad request.' });
    throw e;
  }
}
