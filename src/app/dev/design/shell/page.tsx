import '@/app/globals.css'; // app styles: not loaded on the public site (it has its own, 6D+)
import type { Metadata, Route } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { AppBar, AppPage, AppShell, type AppTab } from '@/components/app/app-shell';
import { CompletenessMeter } from '@/components/app/completeness-meter';
import { MembershipCard } from '@/components/app/membership-card';
import { buttonClass } from '@/components/ui/button';
import { Card, StatTile } from '@/components/ui/card';
import { Icon } from '@/components/ui/icon';
import { ListGroup, ListRow } from '@/components/ui/list-group';
import { StatusPill } from '@/components/ui/pills';

export const metadata: Metadata = { title: 'App shell', robots: { index: false, follow: false } };

const here = '/dev/design/shell';
const q = (tab: string) => `${here}?tab=${tab}` as Route;

/** Member tab set (FR-APP-002). Real routes are wired in 1A. */
const tabs: AppTab[] = [
  { href: here, label: 'Home', icon: 'home', exact: true },
  { href: q('page'), label: 'My Page', icon: 'edit' },
  { href: q('enquiries'), label: 'Enquiries', icon: 'inbox', badge: 3 },
  { href: q('insights'), label: 'Insights', icon: 'chart' },
  { href: q('profile'), label: 'Profile', icon: 'user' },
];

export default function ShellPreview() {
  if (process.env.NODE_ENV === 'production') notFound();
  return (
    <AppShell
      nav={{ tabs, groups: [{ items: tabs }] }}
      user={{ name: 'Ankit Parikh', role: 'Member · Bytenap Networks' }}
    >
      <AppBar
        title="Home"
        actions={
          <Link
            href="/dev/design"
            aria-label="Notifications"
            className="inline-flex size-11 items-center justify-center rounded-full text-xl text-ink hover:bg-tint"
          >
            <Icon name="bell" />
          </Link>
        }
      />
      <AppPage title="Good morning, Ankit" subtitle="Here’s how your page is doing.">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="flex flex-col gap-4">
            <MembershipCard
              name="Ankit Parikh"
              memberSince="2022"
              expiresOn="12 Jan 2027"
              daysLeft={35}
              status="expiring"
            />
            <Card className="flex items-center gap-4">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <p className="font-bold text-ink">Your page</p>
                  <StatusPill status="published" />
                </div>
                <p className="mt-0.5 truncate font-mono text-sm text-muted">lvbpluto.com/bytenap-networks</p>
              </div>
              <Link href="/dev/design" className={buttonClass('secondary', 'sm')}>
                <Icon name="share" /> Share
              </Link>
            </Card>
            <CompletenessMeter
              percent={72}
              tips={[
                { label: 'Add 3 gallery photos', href: '/dev/design' },
                { label: 'Add an FAQ', href: '/dev/design' },
              ]}
            />
          </div>
          <div className="flex flex-col gap-4">
            <div className="grid grid-cols-2 gap-3">
              <StatTile label="Views" icon="eye" value={284} change={12} trend={[3, 5, 4, 8, 6, 9, 12]} />
              <StatTile
                label="WhatsApp"
                icon="whatsapp"
                value={21}
                change={8}
                trend={[2, 4, 3, 6, 5, 6, 7]}
              />
            </div>
            <ListGroup title="New enquiries">
              <ListRow
                icon="inbox"
                label="Rakesh Shah"
                description="Office networking for 40 desks"
                value="2h"
                href="/dev/design"
              />
              <ListRow
                icon="inbox"
                label="Priya Mehta"
                description="CCTV for a new showroom"
                value="1d"
                href="/dev/design"
              />
            </ListGroup>
            <ListGroup title="Recent changes by the LT">
              <ListRow
                icon="edit"
                label="Services updated"
                description="By Dr. Suhani Nayak, President"
                value="3d"
              />
            </ListGroup>
          </div>
        </div>
      </AppPage>
    </AppShell>
  );
}
