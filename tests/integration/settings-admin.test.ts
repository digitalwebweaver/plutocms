/** 6A acceptance: settings save/validate/audit/restore, secrets, templates, email types, dashboard health. */
import { randomUUID } from 'node:crypto';
import { and, eq, inArray, like } from 'drizzle-orm';
import { unzipSync, strFromU8 } from 'fflate';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import { ZodError } from 'zod';
import { createDb } from '../../src/db';
import {
  auditLogs,
  chapters,
  emailTemplates,
  ltTerms,
  members,
  notificationLog,
  settings,
  users,
} from '../../src/db/schema';
import { seedBase } from '../../src/db/seed';
import { closeQueues } from '../../src/jobs/queues';
import { addDays, todayIn } from '../../src/lib/format';
import { getRedis, maintenanceKey, workerHeartbeatKey } from '../../src/lib/redis';
import { getActor, type Actor } from '../../src/server/auth/actor';
import { ForbiddenError } from '../../src/server/rbac/require';
import { getSetting } from '../../src/server/settings';
import { exportAllData } from '../../src/server/services/data-export';
import { emailCopy } from '../../src/server/services/email-copy';
import { insertMember } from '../../src/server/services/members';
import { deliveryFor } from '../../src/server/services/mail-delivery';
import { buildEmail, notify } from '../../src/server/services/notifications';
import { sendExpiryReminders } from '../../src/server/services/reminders';
import {
  loadGroup,
  restoreGroup,
  restoreTemplate,
  saveGroup,
  saveTemplate,
} from '../../src/server/services/settings-admin';
import { systemHealth } from '../../src/server/services/system-health';

const db = createDb(inject('dbUrl'));
let chapterId = 0;
let admin: Actor;
let president: Actor;

const auditFor = (target: string) =>
  db
    .select()
    .from(auditLogs)
    .where(and(eq(auditLogs.chapterId, chapterId), eq(auditLogs.targetId, target)));

beforeAll(async () => {
  ({ chapterId } = await seedBase(db, {
    chapterDomain: `set-${randomUUID().slice(0, 6)}.lvbpluto.local`,
    superAdminEmail: `owner-set-${randomUUID().slice(0, 4)}@test.local`,
  }));
  const [sa] = await db
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.chapterId, chapterId), like(users.email, 'owner-set-%')));
  await db
    .update(users)
    .set({ twoFactorEnabled: true, status: 'active' })
    .where(eq(users.id, sa?.id ?? ''));
  admin = (await getActor(db, sa?.id ?? '')) as Actor;
  const { userId } = await insertMember(db, {
    chapterId,
    name: 'Set President',
    email: `set-pres-${randomUUID()}@test.local`,
    businessName: 'Set Co',
  });
  await db.update(users).set({ status: 'active', twoFactorEnabled: true }).where(eq(users.id, userId));
  await db
    .insert(ltTerms)
    .values({
      chapterId,
      userId,
      role: 'president',
      startsOn: addDays(todayIn(), -1),
      endsOn: addDays(todayIn(), 30),
    });
  president = (await getActor(db, userId)) as Actor;
});

afterAll(async () => {
  await getRedis().del(maintenanceKey());
  await closeQueues();
  await db.$client.end();
});

describe('settings groups (FR-SET-001–013)', () => {
  it('LT (even the President) cannot read or change settings', async () => {
    await expect(loadGroup(db, president, 'member_page')).rejects.toBeInstanceOf(ForbiddenError);
    await expect(saveGroup(db, president, 'member_page', {})).rejects.toBeInstanceOf(ForbiddenError);
  });

  it('invalid value (gallery limit −1) → field error, nothing saved', async () => {
    const { values } = await loadGroup(db, admin, 'member_page');
    const err = await saveGroup(db, admin, 'member_page', { ...values, galleryLimit: -1 }).catch((e) => e);
    expect(err).toBeInstanceOf(ZodError);
    expect((err as ZodError).issues[0]?.path).toEqual(['galleryLimit']);
    expect(await getSetting(db, chapterId, 'member_page', 'galleryLimit')).toBe(30);
  });

  it('a change is read at once (cache dropped) and audited with before/after; restore defaults too', async () => {
    const { values } = await loadGroup(db, admin, 'member_page');
    expect(await getSetting(db, chapterId, 'member_page', 'showBadges')).toBe(true); // fills the cache
    const changed = await saveGroup(db, admin, 'member_page', {
      ...values,
      showBadges: false,
      galleryLimit: '12',
    });
    expect(changed.sort()).toEqual(['galleryLimit', 'showBadges']);
    expect(await getSetting(db, chapterId, 'member_page', 'showBadges')).toBe(false);
    expect(await getSetting(db, chapterId, 'member_page', 'galleryLimit')).toBe(12);
    const [row] = await auditFor('member_page.showBadges');
    expect(row).toMatchObject({
      action: 'settings.changed',
      before: { value: true },
      after: { value: false },
    });

    await restoreGroup(db, admin, 'member_page');
    expect(await getSetting(db, chapterId, 'member_page', 'showBadges')).toBe(true);
    expect(await auditFor('member_page.showBadges')).toHaveLength(2);
  });

  it('reminder days 15/3/0 are used by the next daily run (fixed clock)', async () => {
    const { values } = await loadGroup(db, admin, 'membership');
    await saveGroup(db, admin, 'membership', { ...values, reminderDays: [0, 3, 15] });
    const TODAY = '2027-05-01';
    const { userId, memberId } = await insertMember(db, {
      chapterId,
      name: 'Rem Fifteen',
      email: `set-rem-${randomUUID()}@test.local`,
      businessName: 'Fifteen Co',
    });
    await db.update(users).set({ status: 'active' }).where(eq(users.id, userId));
    await db
      .update(members)
      .set({ status: 'active', publishedAt: new Date(), expiresOn: addDays(TODAY, 15) })
      .where(eq(members.id, memberId));
    await sendExpiryReminders(db, chapterId, TODAY);
    const logs = await db.select().from(notificationLog).where(eq(notificationLog.recipientUserId, userId));
    expect(logs.map((l) => l.dedupeKey)).toEqual([expect.stringMatching(/:15$/)]);
  });

  it('General updates the chapter row the public site reads', async () => {
    const { values } = await loadGroup(db, admin, 'general');
    await saveGroup(db, admin, 'general', { ...values, meetingDay: 'Every Thursday', venue: 'Hotel Test' });
    const [c] = await db.select().from(chapters).where(eq(chapters.id, chapterId));
    expect(c).toMatchObject({ meetingDay: 'Every Thursday', venue: 'Hotel Test' });
  });

  it('maintenance mode writes the key the middleware reads; off removes it', async () => {
    const { values } = await loadGroup(db, admin, 'data');
    await saveGroup(db, admin, 'data', {
      ...values,
      maintenanceMode: true,
      maintenanceMessage: 'Back at 6 pm.',
    });
    expect(await getRedis().get(maintenanceKey())).toBe('Back at 6 pm.');
    await saveGroup(db, admin, 'data', { ...values, maintenanceMode: false });
    expect(await getRedis().get(maintenanceKey())).toBeNull();
  });
});

describe('email delivery (D77)', () => {
  it('stores the SMTP password sealed, never shows or audits it, keeps it when left blank', async () => {
    const { values } = await loadGroup(db, admin, 'email');
    await saveGroup(db, admin, 'email', {
      ...values,
      provider: 'smtp',
      smtpHost: 'smtp.example.com',
      smtpPort: '587',
      smtpUser: 'mailer',
      smtpPassword: 'p@ss-Secret-9',
    });
    const [row] = await db
      .select()
      .from(settings)
      .where(and(eq(settings.chapterId, chapterId), eq(settings.key, 'smtpPassword')));
    expect(String(row?.value)).toMatch(/^enc:v1:/);
    expect(JSON.stringify(await auditFor('email.smtpPassword'))).not.toContain('p@ss');
    const reload = await loadGroup(db, admin, 'email');
    expect(reload.values.smtpPassword).toBe('');
    expect(reload.secretsSet.smtpPassword).toBe(true);
    await saveGroup(db, admin, 'email', { ...reload.values, smtpUser: 'mailer2' }); // password left blank
    expect((await deliveryFor(db, chapterId)).delivery).toMatchObject({
      kind: 'smtp',
      host: 'smtp.example.com',
      user: 'mailer2',
      pass: 'p@ss-Secret-9',
    });
    await restoreGroup(db, admin, 'email');
    expect((await deliveryFor(db, chapterId)).delivery).toEqual({ kind: 'server' });
  });

  it('sender name and email from Notifications become the From address', async () => {
    const { values } = await loadGroup(db, admin, 'notifications');
    await saveGroup(db, admin, 'notifications', {
      ...values,
      senderName: 'Pluto, Vadodara',
      senderEmail: 'hi@lvbpluto.com',
    });
    expect((await deliveryFor(db, chapterId)).from).toBe('"Pluto, Vadodara" <hi@lvbpluto.com>');
  });

  it('an email type switched off is logged as suppressed, not sent', async () => {
    const { values } = await loadGroup(db, admin, 'notifications');
    const types = (values.enabledTypes as string[]).filter((t) => t !== 'status_change');
    await saveGroup(db, admin, 'notifications', { ...values, enabledTypes: types });
    const res = await notify(db, {
      type: 'status_change',
      recipientUserId: president.userId,
      chapterId,
      data: { preview: 'p', heading: 'h', paragraphs: ['x'] },
    });
    expect(res.status).toBe('suppressed');
    const [log] = await db.select().from(notificationLog).where(eq(notificationLog.id, res.logId));
    expect(log?.error).toBe('Turned off in settings');
    await restoreGroup(db, admin, 'notifications');
  });
});

describe('email templates (FR-NOTIF-012)', () => {
  const data = {
    preview: 'p',
    heading: 'Your page is live',
    paragraphs: ['Hi Set,', 'Visitors can see it.'],
    button: { label: 'Open', href: 'https://x.test/app' },
  };

  it('edited copy is what the email uses; unknown placeholders are refused; restore returns to default', async () => {
    await expect(
      saveTemplate(db, admin, 'status_change', {
        subject: 'Hi {{nope}}',
        preview: '',
        bodyMd: '# {{heading}}\n\n{{message}}',
      }),
    ).rejects.toBeInstanceOf(ZodError);
    await saveTemplate(db, admin, 'status_change', {
      subject: 'Update from {{chapter}}',
      preview: 'News',
      bodyMd: '# {{heading}}\n\n{{message}}\n\nThanks, the LT\n\n[{{buttonLabel}}]({{link}})',
    });
    const mail = await buildEmail(db, { logId: 0, type: 'status_change', to: 'a@b.c', chapterId, data });
    expect(mail.subject).toBe('Update from LVB Pluto');
    expect(mail.html).toContain('Thanks, the LT');
    expect(mail.text).toContain('Visitors can see it.');
    const [row] = await auditFor('status_change');
    expect(row?.action).toBe('email_template.changed');

    await restoreTemplate(db, admin, 'status_change');
    expect((await emailCopy(db, chapterId, 'status_change')).edited).toBe(false);
    const rows = await db
      .select()
      .from(emailTemplates)
      .where(and(eq(emailTemplates.chapterId, chapterId), eq(emailTemplates.key, 'status_change')));
    expect(rows).toEqual([]);
  });

  it('LT cannot edit templates', async () => {
    await expect(
      saveTemplate(db, president, 'enquiry', { subject: 'x x x', preview: '', bodyMd: 'some text here' }),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });
});

describe('dashboard and export (FR-SET-011, FR-SET-015)', () => {
  it('health: db and redis ok; worker ok only while its heartbeat is fresh', async () => {
    await getRedis().del(workerHeartbeatKey());
    expect(await systemHealth(db)).toMatchObject({
      db: 'ok',
      redis: 'ok',
      worker: 'down',
      lastBackupAt: null,
    });
    await getRedis().set(workerHeartbeatKey(), new Date().toISOString(), 'EX', 90);
    expect((await systemHealth(db)).worker).toBe('ok');
    await getRedis().del(workerHeartbeatKey());
  });

  it('export: Super Admin only; one CSV per table, secrets blanked, audited', async () => {
    await expect(exportAllData(db, president)).rejects.toBeInstanceOf(ForbiddenError);
    const { values } = await loadGroup(db, admin, 'email');
    await saveGroup(db, admin, 'email', {
      ...values,
      provider: 'smtp',
      smtpHost: 'h',
      smtpPassword: 'zip-secret-1',
    });
    const { zip } = await exportAllData(db, admin);
    const files = unzipSync(zip);
    expect(Object.keys(files)).toEqual(
      expect.arrayContaining(['members.csv', 'media.csv', 'settings.csv', 'README.txt']),
    );
    expect(Object.keys(files)).not.toContain('accounts.csv');
    const settingsCsv = strFromU8(files['settings.csv'] ?? new Uint8Array());
    expect(settingsCsv).not.toContain('enc:v1:');
    expect(strFromU8(files['users.csv'] ?? new Uint8Array())).toContain('Set President');
    const [log] = await db
      .select()
      .from(auditLogs)
      .where(and(eq(auditLogs.chapterId, chapterId), inArray(auditLogs.action, ['data.exported'])));
    expect(log).toBeDefined();
    await restoreGroup(db, admin, 'email');
  });
});
