import { render } from '@react-email/render';
import { and, eq } from 'drizzle-orm';
import type { Db } from '@/db';
import { chapters, emailTemplates } from '@/db/schema';
import { CopyEmail, fillSubject, type CopyVars } from '@/emails/copy-email';
import { emailTemplateDefaults, templateDefault } from '@/emails/template-defaults';

/**
 * Email copy (FR-NOTIF-012): the Super Admin's edited version of a template, or its default. Every email,
 * queued or sent at once, is composed here, so the editor preview is exactly what people receive.
 */
export type Copy = { subject: string; preview: string; bodyMd: string; edited: boolean };

export async function emailCopy(db: Db, chapterId: number, key: string): Promise<Copy> {
  const d = templateDefault(key);
  if (!d) throw new Error(`Unknown email template: ${key}`);
  const [row] = await db
    .select({
      subject: emailTemplates.subject,
      preview: emailTemplates.preview,
      bodyMd: emailTemplates.bodyMd,
    })
    .from(emailTemplates)
    .where(and(eq(emailTemplates.chapterId, chapterId), eq(emailTemplates.key, key)));
  return row
    ? { subject: row.subject, preview: row.preview || d.preview, bodyMd: row.bodyMd, edited: true }
    : { subject: d.subject, preview: d.preview, bodyMd: d.bodyMd, edited: false };
}

export async function chapterName(db: Db, chapterId: number) {
  const [c] = await db.select({ name: chapters.name }).from(chapters).where(eq(chapters.id, chapterId));
  return c?.name ?? 'LVB Pluto';
}

/** Subject, HTML and plain text (FR-NOTIF-011) from copy + placeholder values. */
export async function renderCopy(copy: Pick<Copy, 'subject' | 'preview' | 'bodyMd'>, vars: CopyVars) {
  const node = CopyEmail({ preview: copy.preview, md: copy.bodyMd, vars });
  const [html, text] = await Promise.all([render(node), render(node, { plainText: true })]);
  return { subject: fillSubject(copy.subject, vars), html, text };
}

export async function composeEmail(db: Db, chapterId: number, key: string, vars: CopyVars) {
  const [copy, chapter] = await Promise.all([emailCopy(db, chapterId, key), chapterName(db, chapterId)]);
  return renderCopy(copy, { chapter, ...vars });
}

/** The editor's sample values (the preview and "send test"). */
export const sampleVars = (key: string): CopyVars =>
  Object.fromEntries(Object.entries(templateDefault(key)?.vars ?? {}).map(([k, v]) => [k, v.sample]));

export const templateKeys = () => emailTemplateDefaults.map((t) => t.key);
