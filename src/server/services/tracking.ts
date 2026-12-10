import { createHash } from 'node:crypto';
import { z } from 'zod';
import type { Db } from '@/db';
import { pageEvents, pageEventTypes } from '@/db/schema';
import { getEnv } from '@/lib/env';
import { todayIn } from '@/lib/format';
import { publicMember } from './public-member';

/**
 * First-party page events (FR-APP-012): no cookies, no third-party trackers. The visitor is a daily hash of
 * network + browser + a secret, so a person can't be followed across days or identified (NFR-COMP).
 */

const BOT = /bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|lighthouse|headless/i;

export const eventInput = z.object({
  m: z.number().int().positive(),
  t: z.enum(pageEventTypes),
  r: z.string().max(500).optional(),
});

/** Where the visit came from, as a category (never the full URL). */
export function referrerCategory(ref: string | undefined, ownHost: string | null) {
  if (!ref) return 'direct';
  let host = '';
  try {
    host = new URL(ref).hostname.replace(/^www\./, '');
  } catch {
    return 'direct';
  }
  if (ownHost && host === ownHost.replace(/^www\./, '')) return 'chapter';
  if (/(^|\.)(google|bing|duckduckgo|yahoo|ecosia)\./.test(host)) return 'search';
  if (
    /(^|\.)(chatgpt\.com|openai\.com|perplexity\.ai|gemini\.google\.com|copilot\.microsoft\.com)$/.test(host)
  )
    return 'ai';
  if (
    /(^|\.)(whatsapp|wa\.me|facebook|fb|instagram|linkedin|lnkd\.in|t\.co|x\.com|twitter|youtube)/.test(host)
  )
    return 'social';
  return 'other';
}

export async function recordEvent(
  db: Db,
  raw: unknown,
  ctx: { ip: string; userAgent: string; ownHost: string | null; chapterId: number },
) {
  if (BOT.test(ctx.userAgent)) return false;
  const e = eventInput.parse(raw);
  if (!(await publicMember(db, e.m, ctx.chapterId))) return false;
  const visitorHash = createHash('sha256')
    .update(`${todayIn()}|${ctx.ip}|${ctx.userAgent}|${getEnv().BETTER_AUTH_SECRET}`)
    .digest('hex');
  await db.insert(pageEvents).values({
    memberId: e.m,
    type: e.t,
    referrerCategory: e.t === 'view' ? referrerCategory(e.r, ctx.ownHost) : null,
    visitorHash,
  });
  return true;
}
