/** 4D acceptance: approval / LT edit / status emails + push + in-app; announcements; email preference. */
import { createECDH, randomBytes, randomUUID } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { Agent, createServer } from 'node:https';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { and, eq, inArray } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import { createDb } from '../../src/db';
import {
  approvals,
  ltTerms,
  members,
  notificationLog,
  pushSubscriptions,
  userNotifications,
  users,
} from '../../src/db/schema';
import { seedBase } from '../../src/db/seed';
import { closeQueues, getQueue } from '../../src/jobs/queues';
import { getEnv } from '../../src/lib/env';
import { addDays, todayIn } from '../../src/lib/format';
import { getActor, type Actor } from '../../src/server/auth/actor';
import {
  fanOutAnnouncement,
  sendAnnouncement,
  type AnnouncementBatch,
} from '../../src/server/services/announcements';
import { decide } from '../../src/server/services/approvals';
import { submitEnquiry } from '../../src/server/services/enquiries';
import { acceptInvite, createInvite } from '../../src/server/services/invites';
import { insertMember, setMemberStatus } from '../../src/server/services/members';
import { saveSection } from '../../src/server/services/page-editor';
import { deliverPush, saveSubscription } from '../../src/server/services/push';
import { requestSlug } from '../../src/server/services/slugs';

const db = createDb(inject('dbUrl'));
let chapterId = 0;
let lt: Actor;

async function person(isLt = false) {
  const { userId, memberId } = await insertMember(db, {
    chapterId,
    name: `Ev ${randomUUID().slice(0, 4)}`,
    email: `ev-${randomUUID()}@test.local`,
    businessName: 'Ev Co',
  });
  const { token } = await createInvite(db, { userId });
  await acceptInvite(db, token, 'mango river cycle tea');
  if (isLt) {
    await db.insert(ltTerms).values({
      chapterId,
      userId,
      role: 'secretary',
      startsOn: addDays(todayIn(), -1),
      endsOn: addDays(todayIn(), 9),
    });
    await db.update(users).set({ twoFactorEnabled: true }).where(eq(users.id, userId));
  }
  return { userId, memberId, actor: (await getActor(db, userId)) as Actor };
}
const logs = (userId: string) =>
  db.select().from(notificationLog).where(eq(notificationLog.recipientUserId, userId));
const notices = (userId: string) =>
  db.select().from(userNotifications).where(eq(userNotifications.userId, userId));

beforeAll(async () => {
  ({ chapterId } = await seedBase(db, {
    chapterDomain: `ev-${randomUUID().slice(0, 6)}.lvbpluto.local`,
    superAdminEmail: `owner-ev-${randomUUID().slice(0, 4)}@test.local`,
  }));
  lt = (await person(true)).actor;
});
afterAll(async () => {
  await closeQueues();
  await db.$client.end();
});

describe('member events', () => {
  it('slug approved → email + in-app notice + push to a test subscription', async () => {
    const m = await person();
    // A fake push service: the subscription's endpoint is a local server (as a browser's would be).
    let received = 0;
    const dir = mkdtempSync(join(tmpdir(), 'push-'));
    execFileSync(
      'openssl',
      [
        'req',
        '-x509',
        '-newkey',
        'rsa:2048',
        '-nodes',
        '-days',
        '1',
        '-subj',
        '/CN=localhost',
        '-keyout',
        join(dir, 'k.pem'),
        '-out',
        join(dir, 'c.pem'),
      ],
      { stdio: 'ignore' },
    );
    const server = createServer(
      { key: readFileSync(join(dir, 'k.pem')), cert: readFileSync(join(dir, 'c.pem')) },
      (req, res) => {
        if (req.method === 'POST') received++;
        req.resume();
        req.on('end', () => res.writeHead(201).end());
      },
    );
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
    const ecdh = createECDH('prime256v1');
    ecdh.generateKeys();
    await saveSubscription(db, m.userId, {
      endpoint: `https://localhost:${(server.address() as AddressInfo).port}/push/${randomUUID()}`,
      keys: { p256dh: ecdh.getPublicKey('base64url'), auth: randomBytes(16).toString('base64url') },
    });

    await requestSlug(db, m.actor, m.memberId, `ev-${randomUUID().slice(0, 6)}`);
    const [req] = await db
      .select()
      .from(approvals)
      .where(and(eq(approvals.memberId, m.memberId), eq(approvals.status, 'pending')));
    await decide(db, lt, { kind: 'slug', id: req?.id, approve: true });

    expect((await logs(m.userId)).map((l) => [l.type, l.status])).toEqual([['approval_result', 'queued']]);
    expect((await notices(m.userId)).map((n) => n.title)).toEqual(['Your page address was approved']);
    const jobs = (await getQueue('email').getJobs(['waiting', 'delayed'])).filter(
      (j) => j.name === 'push' && j.data.userId === m.userId,
    );
    expect(jobs).toHaveLength(1);
    if (getEnv().VAPID_PUBLIC_KEY) {
      const res = await deliverPush(db, jobs[0]?.data, { agent: new Agent({ rejectUnauthorized: false }) });
      expect(res).toMatchObject({ sent: 1 });
      expect(received).toBe(1);
    }
    server.close();
    expect(
      await db.select().from(pushSubscriptions).where(eq(pushSubscriptions.userId, m.userId)),
    ).toHaveLength(1);
  });

  it('LT edits a page → “Your page was updated by Secretary” once per day, however many saves', async () => {
    const m = await person();
    await saveSection(db, lt, m.memberId, 'hero', { designation: 'One', themeAccent: null });
    await saveSection(db, lt, m.memberId, 'hero', { designation: 'Two', themeAccent: null });
    const l = await logs(m.userId);
    expect(l.map((x) => x.type)).toEqual(['lt_edit']);
    expect((await notices(m.userId)).map((n) => n.title)).toEqual(['Your page was updated by Secretary']);
    // The member editing their own page notifies nobody.
    await saveSection(db, m.actor, m.memberId, 'hero', { designation: 'Three', themeAccent: null });
    expect(await logs(m.userId)).toHaveLength(1);
  });

  it('status change → email; suspended → suppressed', async () => {
    const a = await person();
    await setMemberStatus(db, lt, a.memberId, 'on_hold');
    expect((await logs(a.userId)).map((l) => [l.type, l.status])).toEqual([['status_change', 'queued']]);
    const b = await person();
    await setMemberStatus(db, lt, b.memberId, 'suspended');
    expect((await logs(b.userId)).map((l) => [l.type, l.status])).toEqual([['status_change', 'suppressed']]);
  });
});

describe('announcements (FR-LT-005, FR-NOTIF-013)', () => {
  it('email to every active member, not suspended ones; opted-out members get in-app only; enquiries still email them', async () => {
    const active = await person();
    const optedOut = await person();
    const suspended = await person();
    await db.update(users).set({ announcementEmails: false }).where(eq(users.id, optedOut.userId));
    await db.update(members).set({ status: 'suspended' }).where(eq(members.id, suspended.memberId));

    // Unique title: the test database is rebuilt each run, but queued jobs from earlier runs may remain.
    const title = `Meeting moved ${randomUUID().slice(0, 6)}`;
    await sendAnnouncement(db, lt, {
      title,
      body: 'This week we meet on Thursday.',
      push: false,
      email: true,
    });
    const batches = (await getQueue('email').getJobs(['waiting']))
      .filter((j) => j.name === 'announcement.batch' && (j.data as AnnouncementBatch).title === title)
      .map((j) => j.data as AnnouncementBatch);
    const all = batches.flatMap((b) => b.userIds);
    expect(all).toEqual(expect.arrayContaining([active.userId, optedOut.userId]));
    expect(all).not.toContain(suspended.userId);
    for (const b of batches) await fanOutAnnouncement(db, b);
    for (const b of batches) await fanOutAnnouncement(db, b); // a retried batch emails nobody twice

    const ann = await db
      .select()
      .from(notificationLog)
      .where(
        and(
          eq(notificationLog.type, 'announcement'),
          inArray(notificationLog.recipientUserId, [active.userId, optedOut.userId, suspended.userId]),
        ),
      );
    expect(ann.map((l) => [l.recipientUserId, l.status]).sort()).toEqual(
      [
        [active.userId, 'queued'],
        [optedOut.userId, 'suppressed'],
      ].sort(),
    );
    expect((await notices(optedOut.userId)).map((n) => n.title)).toEqual([title]);
    expect(await notices(suspended.userId)).toHaveLength(0);

    // Opting out of announcements doesn't stop enquiry emails.
    await db.update(members).set({ publishedAt: new Date() }).where(eq(members.id, optedOut.memberId));
    await submitEnquiry(
      db,
      {
        memberId: optedOut.memberId,
        name: 'Visitor',
        phone: '9824055555',
        message: 'Hello there, please call.',
      },
      { ip: '203.0.113.77', chapterId },
    );
    expect((await logs(optedOut.userId)).some((l) => l.type === 'enquiry' && l.status === 'queued')).toBe(
      true,
    );
  });
});
