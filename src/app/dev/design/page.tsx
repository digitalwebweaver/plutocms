import '@/app/globals.css'; // app styles: not loaded on the public site (it has its own, 6D+)
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { ReactNode } from 'react';
import { CompletenessMeter } from '@/components/app/completeness-meter';
import { MembershipCard } from '@/components/app/membership-card';
import { SectionHead } from '@/components/site/section-head';
import { Button, buttonClass } from '@/components/ui/button';
import { Card, PageHeader, StatTile } from '@/components/ui/card';
import { Checkbox, Switch } from '@/components/ui/controls';
import { EmptyState, Skeleton, Tile } from '@/components/ui/feedback';
import { Field, Input, Select, Textarea } from '@/components/ui/field';
import { Icon, iconNames } from '@/components/ui/icon';
import { ListGroup, ListRow } from '@/components/ui/list-group';
import { RoleBadge, StatusPill, Tag, type Status } from '@/components/ui/pills';
import { StackTable } from '@/components/ui/stack-table';
import { InteractiveDemo } from './interactive';

export const metadata: Metadata = { title: 'Design system', robots: { index: false, follow: false } };

const colours = [
  ['brand', 'bg-brand'],
  ['brand-strong', 'bg-brand-strong'],
  ['brand-deep', 'bg-brand-deep'],
  ['brand-2', 'bg-brand-2'],
  ['sky', 'bg-sky'],
  ['brand-soft', 'bg-brand-soft'],
  ['tint', 'bg-tint'],
  ['accent', 'bg-accent'],
  ['accent-soft', 'bg-accent-soft'],
  ['ink', 'bg-ink'],
  ['muted', 'bg-muted'],
  ['subtle', 'bg-subtle'],
  ['line', 'bg-line'],
  ['line-strong', 'bg-line-strong'],
  ['success', 'bg-success'],
  ['warning', 'bg-warning'],
  ['danger', 'bg-danger'],
  ['whatsapp', 'bg-whatsapp'],
] as const;

const statuses: Status[] = [
  'active',
  'expiring',
  'expired',
  'on-hold',
  'ended',
  'suspended',
  'deactivated',
  'invited',
  'draft',
  'published',
  'pending',
  'new',
  'contacted',
  'converted',
];

const members = [
  {
    id: 1,
    name: 'Ankit Parikh',
    business: 'Bytenap Networks',
    expires: '12 Jan 2027',
    status: 'expiring' as const,
  },
  {
    id: 2,
    name: 'Dr. Aesha Patel',
    business: 'Monarch Dental Clinic',
    expires: '30 Jun 2027',
    status: 'active' as const,
  },
  {
    id: 3,
    name: 'Mahesh Sonavane',
    business: 'Jupiter Wealth',
    expires: '02 Dec 2026',
    status: 'expired' as const,
  },
];

/** Forces the focus look so it can be reviewed without tabbing. */
const focusLook = 'outline-[3px] outline-offset-2 outline-brand';

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-4 border-t border-line pt-8">
      <h2 className="text-xl font-extrabold text-ink">{title}</h2>
      {children}
    </section>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <p className="text-xs font-bold text-muted">{label}</p>
      <div className="flex flex-wrap items-center gap-3">{children}</div>
    </div>
  );
}

export default function DesignPage() {
  if (process.env.NODE_ENV === 'production') notFound();
  return (
    <main className="mx-auto flex max-w-[1100px] flex-col gap-10 px-4 py-8 lg:px-8">
      <PageHeader
        title="Design system"
        description="Tokens and components from design.md. Dev only (404 in production)."
        actions={
          <Link href="/dev/design/shell" className={buttonClass('secondary', 'sm')}>
            App shell <Icon name="arrow" />
          </Link>
        }
      />

      <Section title="Colour">
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
          {colours.map(([name, bg]) => (
            <div key={name} className="flex flex-col gap-1.5">
              <span className={`h-14 rounded-chip border border-line ${bg}`} />
              <span className="font-mono text-xs text-muted">{name}</span>
            </div>
          ))}
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="flex h-20 items-end rounded-card bg-grad p-3 text-sm font-bold text-white">
            bg-grad
          </div>
          <div className="flex h-20 items-end rounded-card bg-grad-deep p-3 text-sm font-bold text-white">
            bg-grad-deep
          </div>
        </div>
      </Section>

      <Section title="Typography">
        <p className="text-[clamp(30px,8.4vw,52px)] leading-[1.05] font-extrabold tracking-tight">
          Where Vadodara’s businesses grow together.
        </p>
        <p className="text-[clamp(26px,4vw,40px)] leading-[1.1] font-extrabold">Heading two</p>
        <p className="text-lg font-bold">Card title · 18px bold</p>
        <p className="max-w-[68ch] text-base">
          Body copy, 16px at 1.6 line height. Members see their own membership dates; nobody else’s. Gujarati
          and Hindi save and render correctly: વડોદરા ·{' '}
          <span className="font-hindi">मिलेंगे सबके हाथ, तब ही तो होंगे कामयाब</span>
        </p>
        <p className="text-sm font-semibold text-muted">Small label · 14px semibold</p>
        <p className="font-mono text-sm">lvbpluto.com/shah-interiors</p>
      </Section>

      <Section title="Buttons">
        <Row label="Variants">
          <Button>Primary</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="destructive">Delete</Button>
          <span className="rounded-card bg-brand-deep p-2">
            <Button variant="light">Light</Button>
          </span>
        </Row>
        <Row label="States: focus · disabled · loading · small · with icon">
          <Button className={focusLook}>Focused</Button>
          <Button disabled>Disabled</Button>
          <Button loading>Publishing</Button>
          <Button size="sm" variant="secondary">
            Small
          </Button>
          <Button variant="secondary">
            <Icon name="share" /> Share
          </Button>
        </Row>
        <Row label="Block (full width on phones)">
          <Button block>Save contact</Button>
        </Row>
      </Section>

      <Section title="Form fields">
        <div className="grid gap-5 sm:grid-cols-2">
          <Field id="f-name" label="Business name" hint="As it should appear on your page.">
            <Input id="f-name" placeholder="Shah Interiors" />
          </Field>
          <Field id="f-phone" label="Mobile">
            <Input
              id="f-phone"
              icon="phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder="+91"
            />
          </Field>
          <Field id="f-focus" label="Focused">
            <Input
              id="f-focus"
              defaultValue="Interior design"
              className="border-brand-2 bg-surface shadow-focus"
            />
          </Field>
          <Field id="f-email" label="Email" error="Enter a valid email address.">
            <Input id="f-email" invalid icon="mail" defaultValue="shah@interiors" />
          </Field>
          <Field id="f-cat" label="Category">
            <Select id="f-cat" defaultValue="design">
              <option value="design">Design &amp; Creative</option>
              <option value="health">Healthcare</option>
              <option value="tech">Technology</option>
            </Select>
          </Field>
          <Field id="f-dis" label="Slug" hint="Changes need LT approval.">
            <Input id="f-dis" disabled defaultValue="shah-interiors" className="font-mono" />
          </Field>
          <div className="sm:col-span-2">
            <Field id="f-about" label="About the business" optional>
              <Textarea id="f-about" placeholder="What you do, for whom, and since when." />
            </Field>
          </div>
        </div>
      </Section>

      <Section title="Controls">
        <Card className="flex flex-col divide-y divide-line py-1">
          <Switch
            id="s-1"
            label="Show gallery section"
            description="Visible on your public page"
            defaultChecked
          />
          <Switch id="s-2" label="Announcement emails" />
          <Switch id="s-3" label="Mandatory 2FA for LT" description="Locked on" defaultChecked disabled />
        </Card>
        <Card className="flex flex-col py-1">
          <Checkbox id="c-1" label="I’ve saved my recovery codes" defaultChecked />
          <Checkbox
            id="c-2"
            label="Decorative image"
            description="Skip alt text for purely decorative photos"
          />
          <Checkbox id="c-3" label="Disabled option" disabled />
        </Card>
        <InteractiveDemo />
      </Section>

      <Section title="Pills, badges, tags">
        <Row label="StatusPill">
          {statuses.map((s) => (
            <StatusPill key={s} status={s} />
          ))}
        </Row>
        <Row label="RoleBadge">
          <RoleBadge>President · 2026–27</RoleBadge>
          <RoleBadge lead>Visitor Host Lead · Jan–Jun 2027</RoleBadge>
          <RoleBadge>Social Media · Jan–Jun 2027</RoleBadge>
        </Row>
        <Row label="Tag">
          <Tag>Interior design</Tag>
          <Tag>Vadodara</Tag>
          <Tag>Since 2014</Tag>
        </Row>
        <Row label="Tile">
          <Tile icon="briefcase" size="sm" />
          <Tile icon="users" />
          <Tile icon="award" size="lg" />
          <Tile icon="calendar" tone="soft" />
          <span className="rounded-card bg-brand-deep p-2">
            <Tile icon="globe" tone="glass" />
          </span>
        </Row>
      </Section>

      <Section title="Cards and stats">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatTile label="Page views" icon="eye" value="1,284" change={12} trend={[3, 5, 4, 8, 6, 9, 12]} />
          <StatTile label="Calls" icon="phone" value={46} change={-4} trend={[6, 5, 7, 4, 5, 3, 4]} />
          <StatTile label="WhatsApp" icon="whatsapp" value={71} change={18} trend={[2, 4, 3, 6, 7, 6, 9]} />
          <StatTile label="Enquiries" icon="inbox" value={9} />
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          <MembershipCard
            name="Ankit Parikh"
            memberSince="2022"
            expiresOn="12 Jan 2027"
            daysLeft={35}
            status="expiring"
          />
          <CompletenessMeter
            percent={72}
            tips={[
              { label: 'Add 3 gallery photos', href: '/dev/design' },
              { label: 'Add an FAQ', href: '/dev/design' },
            ]}
          />
        </div>
      </Section>

      <Section title="States: empty and loading">
        <div className="grid gap-4 sm:grid-cols-2">
          <Card>
            <EmptyState
              icon="inbox"
              title="No enquiries yet"
              description="Share your page and enquiries from visitors will appear here."
              action={<Button size="sm">Share my page</Button>}
            />
          </Card>
          <Card className="flex flex-col gap-3" role="status" aria-busy="true">
            <span className="sr-only">Loading…</span>
            <div className="flex items-center gap-3">
              <Skeleton className="size-12 rounded-full" />
              <div className="flex flex-1 flex-col gap-2">
                <Skeleton className="h-4 w-2/3" />
                <Skeleton className="h-3 w-1/3" />
              </div>
            </div>
            <Skeleton className="h-24 w-full rounded-card" />
            <Skeleton className="h-4 w-5/6" />
          </Card>
        </div>
      </Section>

      <Section title="StackTable (stacks below 640px)">
        <StackTable
          caption="Members expiring soon"
          rowKey={(m) => m.id}
          rows={members}
          columns={[
            { key: 'name', header: 'Member', primary: true, cell: (m) => m.name },
            { key: 'biz', header: 'Business', cell: (m) => m.business },
            { key: 'exp', header: 'Expires', numeric: true, cell: (m) => m.expires },
            { key: 'st', header: 'Status', cell: (m) => <StatusPill status={m.status} /> },
          ]}
        />
      </Section>

      <Section title="ListGroup (settings-style)">
        <div className="grid gap-6 lg:grid-cols-2">
          <ListGroup title="My page">
            <ListRow
              icon="link"
              label="Page address"
              description="lvbpluto.com/shah-interiors"
              href="/dev/design"
            />
            <ListRow icon="share" label="Share and QR code" href="/dev/design" />
          </ListGroup>
          <ListGroup title="Account">
            <ListRow icon="lock" label="Security" description="Password, 2FA, sessions" href="/dev/design" />
            <ListRow icon="bell" label="Notifications" value="On" href="/dev/design" />
            <ListRow icon="logout" label="Log out" destructive href="/dev/design" />
          </ListGroup>
        </div>
      </Section>

      <Section title="Public site: section head">
        <SectionHead
          label="Members"
          title="Meet the people behind Pluto"
          lead="Each member represents a business category in the chapter."
        />
        <div className="rounded-sheet bg-grad-deep p-6">
          <SectionHead tone="dark" label="Visit us" title="Attend a meeting as our guest" />
        </div>
      </Section>

      <Section title={`Icons (${iconNames.length})`}>
        <ul className="grid grid-cols-4 gap-2 sm:grid-cols-8">
          {iconNames.map((n) => (
            <li key={n} className="flex flex-col items-center gap-1.5 rounded-chip border border-line p-3">
              <Icon name={n} className="text-2xl text-brand" />
              <span className="max-w-full truncate font-mono text-[11px] text-muted">{n}</span>
            </li>
          ))}
        </ul>
      </Section>
    </main>
  );
}
