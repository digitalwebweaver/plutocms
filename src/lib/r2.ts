import { randomUUID } from 'node:crypto';
import {
  CreateBucketCommand,
  DeleteObjectsCommand,
  GetObjectCommand,
  HeadBucketCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { getEnv } from './env';

const globalForS3 = globalThis as unknown as { s3?: S3Client };

/** S3 client for Cloudflare R2 (production) or a local S3-compatible server (dev). */
export function getS3(): S3Client {
  if (!globalForS3.s3) {
    const env = getEnv();
    globalForS3.s3 = new S3Client({
      region: 'auto',
      endpoint: env.R2_ENDPOINT ?? `https://${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
      credentials: { accessKeyId: env.R2_ACCESS_KEY_ID, secretAccessKey: env.R2_SECRET_ACCESS_KEY },
      forcePathStyle: true, // R2 accepts it; local servers need it
      // The SDK otherwise signs a CRC32 of the *empty* body into presigned PUT URLs, so every real
      // browser upload fails with BadDigest (R2 and local S3 alike). Only add checksums when required.
      requestChecksumCalculation: 'WHEN_REQUIRED',
      responseChecksumValidation: 'WHEN_REQUIRED',
    });
  }
  return globalForS3.s3;
}

/** Create the bucket if missing (local dev and tests; R2 buckets are created in the Cloudflare dashboard). */
export async function ensureBucket(bucket: string) {
  const s3 = getS3();
  try {
    await s3.send(new HeadBucketCommand({ Bucket: bucket }));
  } catch {
    await s3.send(new CreateBucketCommand({ Bucket: bucket }));
  }
}

/** Random, unguessable object key (NFR-SEC-006): `<prefix>/<uuid><ext>`. */
export function randomKey(prefix: string, ext = '') {
  return `${prefix.replace(/\/+$/, '')}/${randomUUID()}${ext}`;
}

/**
 * Short-lived signed PUT URL for a direct browser upload to the private draft prefix.
 * The client must send the same Content-Type. Validation and re-encoding happen in the media worker (3B).
 */
export async function createUploadUrl({
  key,
  contentType,
  bucket = getEnv().R2_BUCKET_MEDIA,
  expiresIn = 300,
}: {
  key: string;
  contentType: string;
  bucket?: string;
  expiresIn?: number;
}) {
  const url = await getSignedUrl(
    getS3(),
    new PutObjectCommand({ Bucket: bucket, Key: key, ContentType: contentType }),
    {
      expiresIn,
    },
  );
  return { url, key, bucket, expiresIn };
}

/** Server-side upload (re-encoded media variants). */
export async function putObject(
  key: string,
  body: Uint8Array,
  contentType: string,
  bucket = getEnv().R2_BUCKET_MEDIA,
) {
  await getS3().send(
    new PutObjectCommand({ Bucket: bucket, Key: key, Body: body, ContentType: contentType }),
  );
}

/** Read an object (served through /media/… with access checks). Null when missing. */
export async function getObject(key: string, bucket = getEnv().R2_BUCKET_MEDIA) {
  try {
    const res = await getS3().send(new GetObjectCommand({ Bucket: bucket, Key: key }));
    return res.Body ? { body: res.Body, contentType: res.ContentType, length: res.ContentLength } : null;
  } catch (e) {
    if ((e as { name?: string }).name === 'NoSuchKey') return null;
    throw e;
  }
}

/** Delete every object under a prefix (a member's media folder, old backups). Returns how many went. */
export async function deletePrefix(prefix: string, bucket = getEnv().R2_BUCKET_MEDIA) {
  if (!prefix || prefix === '/') throw new Error('Refusing to delete a whole bucket');
  let removed = 0;
  let token: string | undefined;
  do {
    const page = await getS3().send(
      new ListObjectsV2Command({ Bucket: bucket, Prefix: prefix, ContinuationToken: token }),
    );
    const keys = (page.Contents ?? []).flatMap((o) => (o.Key ? [{ Key: o.Key }] : []));
    if (keys.length) {
      await getS3().send(
        new DeleteObjectsCommand({ Bucket: bucket, Delete: { Objects: keys, Quiet: true } }),
      );
      removed += keys.length;
    }
    token = page.IsTruncated ? page.NextContinuationToken : undefined;
  } while (token);
  return removed;
}
