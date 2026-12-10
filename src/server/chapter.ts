import 'server-only';
import { headers } from 'next/headers';
import { cache } from 'react';
import { getDb } from '@/db';
import { findChapterForHost } from './services/chapters';

export type { Chapter } from './services/chapters';

/** Current request's chapter, cached per request. */
export const getChapter = cache(async () => findChapterForHost(getDb(), (await headers()).get('host')));
