import 'server-only';
import { headers } from 'next/headers';
import { cache } from 'react';
import { getDb } from '@/db';
import { findChapterForHost } from './services/chapters';

export type { Chapter } from './services/chapters';

/** Current request's chapter, cached per request. */
// Read the request first: during `next build` headers() marks the page dynamic before any DB access.
export const getChapter = cache(async () => {
  const host = (await headers()).get('host');
  return findChapterForHost(getDb(), host);
});
