import { eq } from 'drizzle-orm';
import type { Db } from '@/db';
import { members, users } from '@/db/schema';
import { getEnv } from '@/lib/env';
import { todayIn } from '@/lib/format';
import { roleLabel, type Actor } from '@/server/auth/actor';
import { inApp, notify, push, tell } from './notifications';

/**
 * Member-facing events (FR-NOTIF-007, FR-APP-016, FR-LT-002): approval results, LT edits, status changes,
 * new enquiries. Each becomes an in-app notice, a push (if the member allowed it) and an email (with the
 * usual suppression rules).
 */

const origin = () => getEnv().BETTER_AUTH_URL.replace(/\/$/, '');
const first = (name: string) => name.replace(/^Dr\.\s*/, '').split(' ')[0] ?? name;

async function memberUser(db: Db, memberId: number) {
  const [m] = await db
    .select({ userId: members.userId, name: users.name, chapterId: members.chapterId })
    .from(members)
    .innerJoin(users, eq(users.id, members.userId))
    .where(eq(members.id, memberId));
  return m ?? null;
}

const ITEM = { slug: 'page address', first_publish: 'page', testimonial: 'testimonial' } as const;

export async function approvalDecided(
  db: Db,
  e: { memberId: number; kind: keyof typeof ITEM; approved: boolean; reason: string | null; detail?: string },
) {
  const m = await memberUser(db, e.memberId);
  if (!m) return;
  const item = ITEM[e.kind];
  const result = e.approved ? 'approved' : 'not approved';
  const title = e.kind === 'first_publish' && e.approved ? 'Your page is live' : `Your ${item} was ${result}`;
  const body = [
    e.detail,
    e.approved
      ? e.kind === 'testimonial'
        ? 'It now shows on your page.'
        : e.kind === 'slug'
          ? 'Your page opens at the new address; the old one forwards to it.'
          : 'Visitors can now see your page.'
      : e.reason
        ? `Reason: ${e.reason}`
        : 'Contact your LT if you have questions.',
  ]
    .filter(Boolean)
    .join(' ');
  const link = e.kind === 'slug' ? '/app/profile/slug' : '/app/page';
  await tell(db, {
    userId: m.userId,
    chapterId: m.chapterId,
    inApp: { kind: 'approval', title, body, link },
    push: { title, body, url: link, tag: `approval-${e.kind}` },
    email: {
      type: 'approval_result',
      data: {
        item,
        result,
        preview: body,
        heading: title,
        paragraphs: [`Hi ${first(m.name)},`, body],
        button: { label: e.kind === 'slug' ? 'See my address' : 'Open my page', href: `${origin()}${link}` },
      },
    },
  });
}

/**
 * The LT changed a member's page (FR-NOTIF-007, FR-LT-002). Auto-save fires on every keystroke pause, so
 * the member hears about it once per LT person per day (dedupe key), with in-app and push only then too.
 */
export async function ltEdited(db: Db, by: Actor, memberId: number) {
  if (by.memberId === memberId) return;
  const m = await memberUser(db, memberId);
  if (!m) return;
  const role = roleLabel(by);
  const title = `Your page was updated by ${role}`;
  const body = `${by.name} (${role}) made changes to your draft page. Check them and publish when you’re happy.`;
  const r = await notify(db, {
    type: 'lt_edit',
    recipientUserId: m.userId,
    chapterId: m.chapterId,
    dedupeKey: `lt-edit:${memberId}:${by.userId}:${todayIn()}`,
    data: {
      ltRole: role,
      preview: body,
      heading: title,
      paragraphs: [`Hi ${first(m.name)},`, body],
      button: { label: 'Review my page', href: `${origin()}/app/page` },
    },
  });
  if (r.status === 'duplicate') return;
  await inApp(db, [m.userId], { kind: 'lt_edit', title, body, link: '/app/page' });
  await push(db, m.userId, { title, body, url: '/app/page', tag: `lt-edit-${memberId}` });
}

const STATUS_TEXT: Record<string, string> = {
  active: 'active again',
  on_hold: 'on hold',
  suspended: 'suspended',
  deactivated: 'deactivated',
};

/** FR-MEM-005: the member hears about a status change (suspended/deactivated are suppressed by notify). */
export async function statusChanged(db: Db, memberId: number, status: string) {
  const m = await memberUser(db, memberId);
  if (!m) return;
  const title = `Your membership is ${STATUS_TEXT[status] ?? status}`;
  const body =
    status === 'active'
      ? 'Welcome back: your account and page are active again.'
      : status === 'on_hold'
        ? 'Your membership is on hold. Your login and page stay as they are. Contact your LT with any questions.'
        : 'Contact your LT if you have questions.';
  await tell(db, {
    userId: m.userId,
    chapterId: m.chapterId,
    inApp: { kind: 'status', title, body, link: '/app' },
    email: {
      type: 'status_change',
      data: {
        preview: body,
        heading: title,
        paragraphs: [`Hi ${first(m.name)},`, body],
        button: { label: 'Open the app', href: `${origin()}/app` },
      },
    },
  });
}

/** FR-APP-016: a push for a new enquiry (the email and inbox entry exist already). */
export async function enquiryPush(db: Db, userId: string, enquiryId: number, from: string) {
  await push(db, userId, {
    title: `New enquiry from ${from}`,
    body: 'Tap to reply.',
    url: `/app/enquiries/${enquiryId}`,
    tag: `enquiry-${enquiryId}`,
  });
}
