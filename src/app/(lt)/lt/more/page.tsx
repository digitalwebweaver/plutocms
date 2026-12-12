import type { Metadata } from 'next';
import { AppBar, AppPage } from '@/components/app/app-shell';
import { LogoutButton } from '@/components/app/logout-button';
import { ListGroup, ListRow } from '@/components/ui/list-group';
import { requireArea } from '@/server/auth/session';
import { loadNav } from '@/server/nav';

export const metadata: Metadata = { title: 'More', robots: { index: false } };

/** The phone "More" tab (Super Admin): every area that isn't in the tab bar, grouped as in the sidebar. */
export default async function MorePage() {
  const actor = await requireArea('lt');
  const nav = await loadNav(actor);
  return (
    <>
      <AppBar title="More" actions={<LogoutButton />} />
      <AppPage title="More">
        <div className="flex max-w-xl flex-col gap-5">
          {nav.groups.map((g, i) => (
            <ListGroup key={g.title ?? i} title={g.title}>
              {g.items.map((t) => (
                <ListRow
                  key={t.href}
                  icon={t.icon}
                  label={t.label}
                  value={t.badge ? `${t.badge} new` : undefined}
                  href={t.href}
                />
              ))}
            </ListGroup>
          ))}
        </div>
      </AppPage>
    </>
  );
}
