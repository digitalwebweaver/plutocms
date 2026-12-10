import type { Metadata, Route } from 'next';
import { AppBar, AppPage } from '@/components/app/app-shell';
import { ListGroup, ListRow } from '@/components/ui/list-group';
import { requireArea } from '@/server/auth/session';
import { SETTING_GROUPS } from '@/server/settings/groups';

export const metadata: Metadata = { title: 'Settings', robots: { index: false } };

/** Settings home (FR-SET): every group, plus the email templates. Super Admin only (admin area). */
export default async function SettingsHome() {
  await requireArea('admin');
  const half = Math.ceil(SETTING_GROUPS.length / 2);
  const row = (g: (typeof SETTING_GROUPS)[number]) => (
    <ListRow
      key={g.id}
      icon={g.icon}
      label={g.title}
      description={g.description}
      href={`/admin/settings/${g.id}` as Route}
    />
  );
  return (
    <>
      <AppBar title="Settings" />
      <AppPage
        title="Settings"
        subtitle="Run the chapter site without code changes. Every change is recorded in the audit log."
      >
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 lg:items-start">
          <ListGroup title="Chapter and pages">{SETTING_GROUPS.slice(0, half).map(row)}</ListGroup>
          <div className="flex flex-col gap-5">
            <ListGroup title="Emails, access and data">{SETTING_GROUPS.slice(half).map(row)}</ListGroup>
            <ListGroup title="Email copy">
              <ListRow
                icon="edit"
                label="Email templates"
                description="Subject and text of every email, with preview and test"
                href={'/admin/settings/emails' as Route}
              />
            </ListGroup>
          </div>
        </div>
      </AppPage>
    </>
  );
}
