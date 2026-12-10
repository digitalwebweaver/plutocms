import type { Metadata, Route } from 'next';
import { AppBar, AppPage } from '@/components/app/app-shell';
import { SettingsNav } from '@/components/app/settings-nav';
import { ListGroup, ListRow } from '@/components/ui/list-group';
import { getDb } from '@/db';
import { formatDate } from '@/lib/format';
import { requireArea } from '@/server/auth/session';
import { listTemplates } from '@/server/services/settings-admin';

export const metadata: Metadata = { title: 'Email templates · Settings', robots: { index: false } };

const GROUPS: { title: string; keys: string[] }[] = [
  {
    title: 'To members',
    keys: [
      'enquiry',
      'expiry_30',
      'expiry_7',
      'expiry_0',
      'approval_result',
      'lt_edit',
      'status_change',
      'announcement',
    ],
  },
  { title: 'To the LT', keys: ['visitor_enquiry', 'expiry_lt'] },
  { title: 'Logins and security', keys: ['invite', 'password_reset', 'otp', 'new_device', 'change_email'] },
];

/** FR-NOTIF-012: every email the site sends; edited ones say so. */
export default async function EmailTemplates() {
  const actor = await requireArea('admin');
  const list = await listTemplates(getDb(), actor);
  const byKey = new Map(list.map((t) => [t.key, t]));
  return (
    <>
      <AppBar title="Email templates" back="/admin/settings" />
      <AppPage
        title="Email templates"
        subtitle="The words of every email. Layout and branding stay the same."
      >
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[220px_minmax(0,1fr)]">
          <SettingsNav active="emails" />
          <div className="flex max-w-2xl flex-col gap-5">
            {GROUPS.map((g) => (
              <ListGroup key={g.title} title={g.title}>
                {g.keys.flatMap((k) => {
                  const t = byKey.get(k);
                  return t
                    ? [
                        <ListRow
                          key={k}
                          icon="mail"
                          label={t.label}
                          description={`To: ${t.to}`}
                          value={
                            t.editedAt
                              ? `Edited ${formatDate(t.editedAt.toISOString().slice(0, 10))}`
                              : undefined
                          }
                          href={`/admin/settings/emails/${k}` as Route}
                        />,
                      ]
                    : [];
                })}
              </ListGroup>
            ))}
          </div>
        </div>
      </AppPage>
    </>
  );
}
