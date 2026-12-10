import type { NextRequest } from 'next/server';
import { getDb } from '@/db';
import { getEnv } from '@/lib/env';
import { applySesNotice, isSnsUrl, snsMessage, verifySns } from '@/server/services/ses-webhook';

export const dynamic = 'force-dynamic';

/**
 * SES → SNS → here (FR-NOTIF-009). Unsigned or foreign messages get 403. A subscription confirmation is
 * confirmed by visiting Amazon's SubscribeURL (only an sns.*.amazonaws.com link).
 */
export async function POST(req: NextRequest) {
  let msg;
  try {
    msg = snsMessage.parse(JSON.parse((await req.text()).slice(0, 256_000)));
  } catch {
    return new Response('Bad request', { status: 400 });
  }
  if (!(await verifySns(msg, { topicArn: getEnv().SES_SNS_TOPIC_ARN }).catch(() => false)))
    return new Response('Forbidden', { status: 403 });
  if (msg.Type === 'SubscriptionConfirmation') {
    if (msg.SubscribeURL && isSnsUrl(msg.SubscribeURL)) await fetch(msg.SubscribeURL);
    return new Response('Subscribed', { status: 200 });
  }
  if (msg.Type === 'Notification') {
    try {
      return new Response(await applySesNotice(getDb(), msg.Message), { status: 200 });
    } catch {
      return new Response('Ignored', { status: 200 }); // not an SES event we know: don't make SNS retry
    }
  }
  return new Response('OK', { status: 200 });
}
