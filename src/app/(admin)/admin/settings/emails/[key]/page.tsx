import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { AppBar, AppPage } from '@/components/app/app-shell';
import { TemplateEditor } from '@/components/app/template-editor';
import { getDb } from '@/db';
import { templateDefault } from '@/emails/template-defaults';
import { requireArea } from '@/server/auth/session';
import { loadTemplate, previewTemplate } from '@/server/services/settings-admin';

type Props = { params: Promise<{ key: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const d = templateDefault((await params).key);
  return { title: d ? `${d.label} · Email templates` : 'Email templates', robots: { index: false } };
}

/** FR-NOTIF-012: edit one email's subject, inbox preview and text; live preview; send a test to yourself. */
export default async function EditTemplate({ params }: Props) {
  const actor = await requireArea('admin');
  const key = (await params).key;
  if (!templateDefault(key)) notFound();
  const db = getDb();
  const { def, copy } = await loadTemplate(db, actor, key);
  const first = await previewTemplate(db, actor, key, copy);
  return (
    <>
      <AppBar title={def.label} back="/admin/settings/emails" />
      <AppPage title={def.label} subtitle={`To: ${def.to}${copy.edited ? ' · Edited' : ' · Default copy'}`}>
        {/* No settings list here: the editor and its preview need the width. */}
        <div className="max-w-6xl">
          <TemplateEditor
            templateKey={key}
            initial={{ subject: copy.subject, preview: copy.preview, bodyMd: copy.bodyMd }}
            edited={copy.edited}
            vars={Object.entries(def.vars).map(([k, v]) => ({ key: k, label: v.label }))}
            firstPreview={{ subject: first.subject, html: first.html }}
          />
        </div>
      </AppPage>
    </>
  );
}
