import type { Metadata, Route } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { AppBar, AppPage } from '@/components/app/app-shell';
import { SettingsForm } from '@/components/app/settings-form';
import { SettingsNav } from '@/components/app/settings-nav';
import { buttonClass } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Icon } from '@/components/ui/icon';
import { getDb } from '@/db';
import { requireArea } from '@/server/auth/session';
import { loadGroup } from '@/server/services/settings-admin';
import { groupDef } from '@/server/settings/groups';

type Props = { params: Promise<{ group: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const def = groupDef((await params).group);
  return { title: def ? `${def.title} · Settings` : 'Settings', robots: { index: false } };
}

/** One settings group (FR-SET-001–013): form on the right, the other groups beside it on desktop. */
export default async function SettingsGroup({ params }: Props) {
  const actor = await requireArea('admin');
  const id = (await params).group;
  if (!groupDef(id)) notFound();
  const { def, values, secretsSet } = await loadGroup(getDb(), actor, id);
  const { fields, title, description, links } = def;
  return (
    <>
      <AppBar title={title} back="/admin/settings" />
      <AppPage title={title} subtitle={description}>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[220px_minmax(0,1fr)]">
          <SettingsNav active={def.id} />
          <div className="flex max-w-2xl flex-col gap-5">
            {def.id === 'email' && (
              <Card className="flex gap-3 border-brand-soft bg-brand-soft/40 text-[14px] text-ink">
                <Icon name="info" className="mt-0.5 flex-none text-lg text-brand" />
                <p>
                  “Server setting” uses the email service configured on the server. Choose SMTP or Amazon SES
                  to send through your own account. Passwords are stored encrypted and never shown again.
                </p>
              </Card>
            )}
            <SettingsForm def={{ id: def.id, title, fields }} initial={values} secretsSet={secretsSet} />
            {def.id === 'data' && (
              <Card className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="font-extrabold text-ink">Export all data</h2>
                  <p className="text-[13.5px] text-muted">
                    A ZIP with every table as a spreadsheet (CSV) and the list of stored files. Login secrets
                    are left out. The export is recorded in the audit log.
                  </p>
                </div>
                <a href="/admin/export" className={buttonClass('secondary', 'sm')} download>
                  <Icon name="box" /> Download ZIP
                </a>
              </Card>
            )}
            {links && (
              <ul className="flex flex-wrap gap-2">
                {links.map((l) => (
                  <li key={l.href}>
                    <Link href={l.href as Route} className={buttonClass('ghost', 'sm')}>
                      {l.label} <Icon name="arrow" />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </AppPage>
    </>
  );
}
