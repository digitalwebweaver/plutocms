import { and, eq } from 'drizzle-orm';
import { z } from 'zod';
import type { Db } from '@/db';
import { chapters, emailTemplates } from '@/db/schema';
import { placeholdersIn } from '@/emails/copy-email';
import { emailTemplateDefaults, templateDefault } from '@/emails/template-defaults';
import { seal } from '@/lib/secret-box';
import type { Actor } from '@/server/auth/actor';
import { requirePermission } from '@/server/rbac/require';
import { getGroup, writeSettings, type GroupValues } from '@/server/settings';
import { settingDefaults, type SettingGroup } from '@/server/settings/defaults';
import { groupDef, groupSchema, type GroupDef } from '@/server/settings/groups';
import { audit } from './audit';
import { emailCopy, renderCopy, sampleVars } from './email-copy';
import { sendChapterMail } from './mail-delivery';

/**
 * Super Admin settings (6A, FR-SET-001–015, FR-NOTIF-012). Only `settings.manage` (Super Admin) gets in;
 * every change is validated against the group's schema and audited with before/after.
 */

export class SettingsError extends Error {}

/** General: chapter name and meeting details live on the chapter row, which the public site reads. */
const CHAPTER_FIELDS = {
  chapterName: 'name',
  meetingDay: 'meetingDay',
  meetingTime: 'meetingTime',
  venue: 'venue',
} as const;

function defOrThrow(id: string): GroupDef {
  const def = groupDef(id);
  if (!def) throw new SettingsError('Unknown settings group');
  return def;
}

/** Values for the form. Secrets come back empty with `<key>Set: true` when one is stored. */
export async function loadGroup(db: Db, actor: Actor | null, id: string) {
  const me = await requirePermission(db, actor, 'settings.manage');
  const def = defOrThrow(id);
  const values = { ...(await getGroup(db, me.chapterId, def.id)) } as Record<string, unknown>;
  if (def.id === 'general') {
    const [c] = await db.select().from(chapters).where(eq(chapters.id, me.chapterId));
    for (const [k, col] of Object.entries(CHAPTER_FIELDS)) values[k] = c?.[col] ?? values[k] ?? '';
  }
  const secretsSet: Record<string, boolean> = {};
  for (const f of def.fields)
    if (f.kind === 'secret') {
      secretsSet[f.key] = !!values[f.key];
      values[f.key] = '';
    }
  return { def, values, secretsSet };
}

/**
 * Save a group. Throws ZodError (field errors) for invalid input; nothing is saved then. An empty secret
 * keeps the stored one. Returns the keys that changed.
 */
export async function saveGroup(db: Db, actor: Actor | null, id: string, raw: Record<string, unknown>) {
  const me = await requirePermission(db, actor, 'settings.manage');
  const def = defOrThrow(id);
  const parsed = groupSchema(def).parse(raw) as Record<string, unknown>;
  const secrets = def.fields.filter((f) => f.kind === 'secret').map((f) => f.key);
  // A blank secret keeps the stored one (writeSettings skips undefined); a typed one is stored sealed.
  for (const k of secrets) parsed[k] = parsed[k] ? seal(String(parsed[k])) : undefined;
  if (def.id === 'general') {
    await db
      .update(chapters)
      .set({
        name: String(parsed.chapterName),
        meetingDay: String(parsed.meetingDay) || null,
        meetingTime: String(parsed.meetingTime) || null,
        venue: String(parsed.venue) || null,
      })
      .where(eq(chapters.id, me.chapterId));
  }
  return writeSettings(db, me, def.id, parsed as Partial<GroupValues<SettingGroup>>, secrets);
}

/** "Restore defaults" (FR-SET-013): every field of the group back to its default; audited like a save. */
export async function restoreGroup(db: Db, actor: Actor | null, id: string) {
  const me = await requirePermission(db, actor, 'settings.manage');
  const def = defOrThrow(id);
  const defaults = settingDefaults[def.id] as Record<string, unknown>;
  const values = Object.fromEntries(def.fields.map((f) => [f.key, defaults[f.key]]));
  if (def.id === 'general') {
    await db
      .update(chapters)
      .set({
        name: String(defaults.chapterName),
        meetingDay: String(defaults.meetingDay),
        venue: String(defaults.venue),
      })
      .where(eq(chapters.id, me.chapterId));
  }
  const secrets = def.fields.filter((f) => f.kind === 'secret').map((f) => f.key);
  return writeSettings(db, me, def.id, values as Partial<GroupValues<SettingGroup>>, secrets);
}

/* ── Email templates (FR-NOTIF-012) ─────────────────────────────────────────────────────── */

export async function listTemplates(db: Db, actor: Actor | null) {
  const me = await requirePermission(db, actor, 'settings.manage');
  const edited = await db
    .select({ key: emailTemplates.key, updatedAt: emailTemplates.updatedAt })
    .from(emailTemplates)
    .where(eq(emailTemplates.chapterId, me.chapterId));
  const byKey = new Map(edited.map((e) => [e.key, e.updatedAt]));
  return emailTemplateDefaults.map((t) => ({
    key: t.key,
    label: t.label,
    to: t.to,
    editedAt: byKey.get(t.key) ?? null,
  }));
}

export async function loadTemplate(db: Db, actor: Actor | null, key: string) {
  const me = await requirePermission(db, actor, 'settings.manage');
  const d = templateDefault(key);
  if (!d) throw new SettingsError('Unknown email');
  return { def: d, copy: await emailCopy(db, me.chapterId, key) };
}

export const templateInput = z.object({
  subject: z.string().trim().min(3, 'Add a subject').max(200, 'At most 200 characters'),
  preview: z.string().trim().max(200, 'At most 200 characters'),
  bodyMd: z.string().trim().min(10, 'Add the email text').max(5000, 'At most 5,000 characters'),
});

/** Placeholders in the copy that this email doesn't have (shown as a field error, nothing saved). */
function unknownPlaceholders(key: string, copy: z.infer<typeof templateInput>) {
  const known = new Set(['chapter', ...Object.keys(templateDefault(key)?.vars ?? {})]);
  return placeholdersIn(`${copy.subject} ${copy.preview} ${copy.bodyMd}`).filter((p) => !known.has(p));
}

export async function saveTemplate(db: Db, actor: Actor | null, key: string, raw: unknown) {
  const me = await requirePermission(db, actor, 'settings.manage');
  if (!templateDefault(key)) throw new SettingsError('Unknown email');
  const input = templateInput.parse(raw);
  const unknown = unknownPlaceholders(key, input);
  if (unknown.length)
    throw new z.ZodError([
      {
        code: 'custom',
        path: ['bodyMd'],
        message: `This email has no ${unknown.map((u) => `{{${u}}}`).join(', ')}`,
        input: input.bodyMd,
      },
    ]);
  const before = await emailCopy(db, me.chapterId, key);
  await db
    .insert(emailTemplates)
    .values({ chapterId: me.chapterId, key, ...input, updatedBy: me.userId })
    .onDuplicateKeyUpdate({ set: { ...input, updatedBy: me.userId } });
  await audit(db, {
    chapterId: me.chapterId,
    actorUserId: me.userId,
    action: 'email_template.changed',
    targetType: 'email_template',
    targetId: key,
    before: { subject: before.subject, preview: before.preview, bodyMd: before.bodyMd },
    after: input,
  });
}

export async function restoreTemplate(db: Db, actor: Actor | null, key: string) {
  const me = await requirePermission(db, actor, 'settings.manage');
  await db
    .delete(emailTemplates)
    .where(and(eq(emailTemplates.chapterId, me.chapterId), eq(emailTemplates.key, key)));
  await audit(db, {
    chapterId: me.chapterId,
    actorUserId: me.userId,
    action: 'email_template.restored',
    targetType: 'email_template',
    targetId: key,
  });
}

/** The editor's live preview: unsaved copy with sample values. */
export async function previewTemplate(db: Db, actor: Actor | null, key: string, raw: unknown) {
  const me = await requirePermission(db, actor, 'settings.manage');
  const input = templateInput.parse(raw);
  const [c] = await db.select({ name: chapters.name }).from(chapters).where(eq(chapters.id, me.chapterId));
  return renderCopy(input, { chapter: c?.name ?? 'LVB Pluto', ...sampleVars(key) });
}

/** "Send test": the (unsaved) copy with sample values, to the Super Admin's own address. */
export async function sendTestTemplate(db: Db, actor: Actor | null, key: string, raw: unknown) {
  const me = await requirePermission(db, actor, 'settings.manage');
  const mail = await previewTemplate(db, me, key, raw);
  await sendChapterMail(db, me.chapterId, { to: me.email, ...mail, subject: `[Test] ${mail.subject}` });
  return me.email;
}

/** Settings → Email delivery → "Send test email": proves the saved delivery settings work. */
export async function sendDeliveryTest(db: Db, actor: Actor | null) {
  const me = await requirePermission(db, actor, 'settings.manage');
  const n = await getGroup(db, me.chapterId, 'notifications');
  await sendChapterMail(db, me.chapterId, {
    to: me.email,
    subject: `Test email from ${n.senderName}`,
    text: `This test email was sent with your email delivery settings on ${new Date().toUTCString()}. If you can read it, emails are working.`,
  });
  return me.email;
}
