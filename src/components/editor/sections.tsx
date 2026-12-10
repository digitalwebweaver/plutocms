'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { ImageUploader } from '@/components/app/image-uploader';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Switch } from '@/components/ui/controls';
import { EmptyState } from '@/components/ui/feedback';
import { Field, Input, Textarea } from '@/components/ui/field';
import { Icon } from '@/components/ui/icon';
import { BottomSheet, Dialog } from '@/components/ui/overlay';
import { formatDate } from '@/lib/format';
import { setHeroImageAction } from '@/server/actions/members';
import {
  deleteServiceAction,
  moveServiceAction,
  saveSectionAction,
  saveServiceAction,
} from '@/server/actions/page';
import { useAutosave, useReport } from './autosave';
import { RichText } from './rich-text';

type Img = { id?: number; url: string; srcSet: string; alt: string } | null | undefined;
const err = (fe: Record<string, string> | undefined, k: string) => fe?.[k];

function Grid({ children }: { children: React.ReactNode }) {
  return <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">{children}</div>;
}
function Group({ title, children, hint }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <Card className="flex flex-col gap-5">
      <div>
        <h2 className="text-lg font-extrabold text-ink">{title}</h2>
        {hint && <p className="mt-0.5 text-sm text-muted">{hint}</p>}
      </div>
      {children}
    </Card>
  );
}

/* ── Hero ─────────────────────────────────────────────────────────────────────────── */

function ImageSlot({
  memberId,
  slot,
  label,
  image,
  shape,
}: {
  memberId: number;
  slot: 'avatar' | 'logo' | 'cover';
  label: string;
  image: Img;
  shape: string;
}) {
  const router = useRouter();
  const report = useReport();
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const set = (id: number | null) =>
    new Promise<void>((resolve) =>
      start(async () => {
        await report(() => setHeroImageAction(memberId, slot, id));
        router.refresh();
        resolve();
      }),
    );
  return (
    <div className="flex flex-col gap-2">
      <span className="text-[13.5px] font-bold text-ink">{label}</span>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={image ? `Change ${label.toLowerCase()}` : `Add ${label.toLowerCase()}`}
        className={`relative flex items-center justify-center overflow-hidden border border-dashed border-line-strong bg-tint text-muted hover:border-brand ${shape}`}
      >
        {image ? (
          // eslint-disable-next-line @next/next/no-img-element -- pre-sized WebP variants from /media
          <img
            src={image.url}
            srcSet={image.srcSet}
            sizes="320px"
            alt={image.alt}
            className="size-full object-cover"
          />
        ) : (
          <span className="flex flex-col items-center gap-1 text-[13px] font-semibold">
            <Icon name="camera" className="text-xl" /> Add
          </span>
        )}
      </button>
      {image && (
        <button
          type="button"
          disabled={pending}
          onClick={() => set(null)}
          className="self-start text-[13px] font-semibold text-muted hover:text-danger"
        >
          Remove
        </button>
      )}
      <ImageUploader
        kind={slot}
        memberId={memberId}
        label={label}
        open={open}
        onClose={() => setOpen(false)}
        onUploaded={(img) => set(img.id)}
      />
    </div>
  );
}

export function HeroEditor({
  memberId,
  identity,
  hero,
  initial,
  accents,
}: {
  memberId: number;
  identity: { name: string; businessName: string; category: string | null; city: string | null };
  hero: { avatar?: Img; logo?: Img; cover?: Img };
  initial: { designation: string; tagline: string; themeAccent: string | null };
  accents: readonly string[];
}) {
  const [v, setV] = useState(initial);
  const state = useAutosave(v, (d) => saveSectionAction(memberId, 'hero', d));
  return (
    <div className="flex flex-col gap-5">
      <Group title="Photos" hint="Your photo and logo are square; the cover is a wide banner (3:1).">
        <div className="grid grid-cols-[1fr_1fr] gap-4 sm:grid-cols-[140px_140px_1fr]">
          <ImageSlot
            memberId={memberId}
            slot="avatar"
            label="Your photo"
            image={hero.avatar}
            shape="aspect-square rounded-full"
          />
          <ImageSlot
            memberId={memberId}
            slot="logo"
            label="Business logo"
            image={hero.logo}
            shape="aspect-square rounded-card"
          />
          <div className="col-span-2 sm:col-span-1">
            <ImageSlot
              memberId={memberId}
              slot="cover"
              label="Cover banner"
              image={hero.cover}
              shape="aspect-[3/1] w-full rounded-card"
            />
          </div>
        </div>
      </Group>
      <Group title="Headline">
        <Grid>
          <Field
            id="h-designation"
            label="Designation"
            hint="E.g. Founder & Principal Architect"
            error={err(state.fieldErrors, 'designation')}
          >
            <Input
              id="h-designation"
              value={v.designation}
              maxLength={120}
              onChange={(e) => setV({ ...v, designation: e.target.value })}
            />
          </Field>
          <Field
            id="h-tagline"
            label="Tagline"
            hint="One line about what you do."
            error={err(state.fieldErrors, 'tagline')}
          >
            <Input
              id="h-tagline"
              value={v.tagline}
              maxLength={160}
              onChange={(e) => setV({ ...v, tagline: e.target.value })}
            />
          </Field>
        </Grid>
      </Group>
      <Group title="Page colour" hint="The accent colour for buttons and links on your page.">
        <div role="radiogroup" aria-label="Page colour" className="flex flex-wrap gap-3">
          {accents.map((c, i) => {
            const on = (v.themeAccent ?? accents[0])?.toLowerCase() === c.toLowerCase();
            return (
              <button
                key={c}
                type="button"
                role="radio"
                aria-checked={on}
                aria-label={i === 0 ? 'Chapter blue (default)' : `Colour ${i + 1}`}
                onClick={() => setV({ ...v, themeAccent: i === 0 ? null : c })}
                className={`inline-flex size-11 items-center justify-center rounded-full ring-offset-2 transition-shadow ${on ? 'ring-2 ring-ink' : ''}`}
                style={{ background: c }}
              >
                {on && <Icon name="check" className="text-white" />}
              </button>
            );
          })}
        </div>
      </Group>
      <Group
        title="From your membership"
        hint="Ask the LT to change these; they appear across the chapter site."
      >
        <dl className="grid grid-cols-2 gap-4 text-sm">
          {[
            ['Name', identity.name],
            ['Business', identity.businessName],
            ['Category', identity.category ?? 'Not set'],
            ['City', identity.city ?? 'Not set'],
          ].map(([k, val]) => (
            <div key={k}>
              <dt className="text-[13px] font-bold text-muted">{k}</dt>
              <dd className="font-semibold text-ink">{val}</dd>
            </div>
          ))}
        </dl>
      </Group>
    </div>
  );
}

/* ── Quick actions ────────────────────────────────────────────────────────────────── */

type Phone = { number: string; label: string; public: boolean; whatsapp: boolean };

export function QuickActionsEditor({
  memberId,
  initial,
}: {
  memberId: number;
  initial: { phones: Phone[]; email: string; emailPublic: boolean; bookingUrl: string };
}) {
  const [v, setV] = useState(initial);
  const state = useAutosave(v, (d) => saveSectionAction(memberId, 'quick_actions', d));
  const fe = state.fieldErrors;
  const setPhone = (i: number, p: Partial<Phone>) =>
    setV({ ...v, phones: v.phones.map((x, j) => (j === i ? { ...x, ...p } : x)) });
  return (
    <div className="flex flex-col gap-5">
      <Group title="Phone numbers" hint="Call and WhatsApp buttons on your page. Up to 3 numbers.">
        {v.phones.map((p, i) => (
          <div key={i} className="flex flex-col gap-3 rounded-card border border-line p-4">
            <Grid>
              <Field id={`ph-${i}`} label={`Number ${i + 1}`} error={err(fe, `phones.${i}.number`)}>
                <Input
                  id={`ph-${i}`}
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  icon="phone"
                  value={p.number}
                  invalid={!!err(fe, `phones.${i}.number`)}
                  onChange={(e) => setPhone(i, { number: e.target.value })}
                />
              </Field>
              <Field id={`ph-label-${i}`} label="Label" optional>
                <Input
                  id={`ph-label-${i}`}
                  placeholder="Office, Mobile…"
                  maxLength={30}
                  value={p.label}
                  onChange={(e) => setPhone(i, { label: e.target.value })}
                />
              </Field>
            </Grid>
            <Switch
              id={`ph-pub-${i}`}
              label="Show on my page"
              checked={p.public}
              onChange={(e) => setPhone(i, { public: e.target.checked })}
            />
            <Switch
              id={`ph-wa-${i}`}
              label="WhatsApp on this number"
              checked={p.whatsapp}
              onChange={(e) => setPhone(i, { whatsapp: e.target.checked })}
            />
            <Button
              size="sm"
              variant="ghost"
              className="self-start"
              onClick={() => setV({ ...v, phones: v.phones.filter((_, j) => j !== i) })}
            >
              Remove number
            </Button>
          </div>
        ))}
        {v.phones.length < 3 && (
          <Button
            variant="secondary"
            className="self-start"
            onClick={() =>
              setV({
                ...v,
                phones: [
                  ...v.phones,
                  { number: '', label: '', public: true, whatsapp: v.phones.length === 0 },
                ],
              })
            }
          >
            <Icon name="plus" /> Add a number
          </Button>
        )}
      </Group>
      <Group title="Email and booking">
        <Field id="qa-email" label="Email" error={err(fe, 'email')}>
          <Input
            id="qa-email"
            type="email"
            inputMode="email"
            autoComplete="email"
            icon="mail"
            value={v.email}
            invalid={!!err(fe, 'email')}
            onChange={(e) => setV({ ...v, email: e.target.value })}
          />
        </Field>
        <Switch
          id="qa-email-public"
          label="Show my email on my page"
          description="Shown behind a “Show email” tap, which keeps most spam bots out."
          checked={v.emailPublic}
          onChange={(e) => setV({ ...v, emailPublic: e.target.checked })}
        />
        <Field
          id="qa-booking"
          label="Booking link"
          optional
          hint="Calendly, a booking page or a form (https://…)."
          error={err(fe, 'bookingUrl')}
        >
          <Input
            id="qa-booking"
            type="url"
            inputMode="url"
            icon="calendar"
            value={v.bookingUrl}
            invalid={!!err(fe, 'bookingUrl')}
            onChange={(e) => setV({ ...v, bookingUrl: e.target.value })}
          />
        </Field>
      </Group>
    </div>
  );
}

/* ── About the business / about you ──────────────────────────────────────────────── */

const toList = (s: string) =>
  s
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean);

export function AboutBusinessEditor({
  memberId,
  initial,
}: {
  memberId: number;
  initial: {
    aboutBusiness: string;
    foundedYear: string;
    teamSize: string;
    serviceAreas: string;
    languages: string;
  };
}) {
  const [v, setV] = useState(initial);
  const state = useAutosave(v, (d) =>
    saveSectionAction(memberId, 'about_business', {
      ...d,
      serviceAreas: toList(d.serviceAreas),
      languages: toList(d.languages),
    }),
  );
  const fe = state.fieldErrors;
  return (
    <Group
      title="Your story"
      hint="What you do, who you help and what makes you different. Aim for 3–5 short paragraphs."
    >
      <Field id="ab-story" label="About the business" error={err(fe, 'aboutBusiness')}>
        <RichText
          id="ab-story"
          label="About the business"
          value={v.aboutBusiness}
          invalid={!!err(fe, 'aboutBusiness')}
          onChange={(html) => setV({ ...v, aboutBusiness: html })}
        />
      </Field>
      <Grid>
        <Field id="ab-founded" label="Year founded" optional error={err(fe, 'foundedYear')}>
          <Input
            id="ab-founded"
            inputMode="numeric"
            maxLength={4}
            value={v.foundedYear}
            invalid={!!err(fe, 'foundedYear')}
            onChange={(e) => setV({ ...v, foundedYear: e.target.value.replace(/\D/g, '') })}
          />
        </Field>
        <Field id="ab-team" label="Team size" optional hint="E.g. 12 people" error={err(fe, 'teamSize')}>
          <Input
            id="ab-team"
            maxLength={40}
            value={v.teamSize}
            onChange={(e) => setV({ ...v, teamSize: e.target.value })}
          />
        </Field>
        <Field
          id="ab-areas"
          label="Areas you serve"
          optional
          hint="Separate with commas: Vadodara, Anand"
          error={err(fe, 'serviceAreas')}
        >
          <Input
            id="ab-areas"
            value={v.serviceAreas}
            onChange={(e) => setV({ ...v, serviceAreas: e.target.value })}
          />
        </Field>
        <Field
          id="ab-langs"
          label="Languages"
          optional
          hint="Separate with commas: English, Gujarati, Hindi"
          error={err(fe, 'languages')}
        >
          <Input
            id="ab-langs"
            value={v.languages}
            onChange={(e) => setV({ ...v, languages: e.target.value })}
          />
        </Field>
      </Grid>
    </Group>
  );
}

export function AboutMemberEditor({
  memberId,
  initial,
  memberSince,
  roles,
}: {
  memberId: number;
  initial: { aboutMember: string; yearsExperience: string; qualifications: string };
  memberSince: string | null;
  roles: string[];
}) {
  const [v, setV] = useState(initial);
  const state = useAutosave(v, (d) => saveSectionAction(memberId, 'about_member', d));
  const fe = state.fieldErrors;
  return (
    <div className="flex flex-col gap-5">
      <Group
        title="About you"
        hint="A short bio in your own words: background, what you love about the work."
      >
        <Field id="am-bio" label="Bio" error={err(fe, 'aboutMember')}>
          <RichText
            id="am-bio"
            label="Bio"
            value={v.aboutMember}
            invalid={!!err(fe, 'aboutMember')}
            onChange={(html) => setV({ ...v, aboutMember: html })}
          />
        </Field>
        <Grid>
          <Field id="am-years" label="Years of experience" optional error={err(fe, 'yearsExperience')}>
            <Input
              id="am-years"
              inputMode="numeric"
              maxLength={2}
              value={v.yearsExperience}
              invalid={!!err(fe, 'yearsExperience')}
              onChange={(e) => setV({ ...v, yearsExperience: e.target.value.replace(/\D/g, '') })}
            />
          </Field>
          <Field
            id="am-quals"
            label="Qualifications"
            optional
            hint="E.g. B.Arch, CA, MBA"
            error={err(fe, 'qualifications')}
          >
            <Input
              id="am-quals"
              maxLength={500}
              value={v.qualifications}
              onChange={(e) => setV({ ...v, qualifications: e.target.value })}
            />
          </Field>
        </Grid>
      </Group>
      <Group title="From the chapter" hint="Added automatically.">
        <dl className="grid grid-cols-2 gap-4 text-sm">
          <div>
            <dt className="text-[13px] font-bold text-muted">Member since</dt>
            <dd className="font-semibold text-ink">{memberSince ? formatDate(memberSince) : 'Not set'}</dd>
          </div>
          <div>
            <dt className="text-[13px] font-bold text-muted">Chapter roles</dt>
            <dd className="font-semibold text-ink">{roles.length ? roles.join(', ') : 'None this term'}</dd>
          </div>
        </dl>
      </Group>
    </div>
  );
}

/* ── Products and services ───────────────────────────────────────────────────────── */

type Service = {
  id: number;
  title: string;
  description: string | null;
  priceText: string | null;
  imageMediaId: number | null;
  image: { url: string; srcSet: string; alt: string } | null;
};

export function ServicesEditor({ memberId, items }: { memberId: number; items: Service[] }) {
  const router = useRouter();
  const report = useReport();
  const [editing, setEditing] = useState<Service | 'new' | null>(null);
  const [removing, setRemoving] = useState<Service | null>(null);
  const [pending, start] = useTransition();
  const act = (fn: () => Promise<{ ok?: boolean }>) =>
    start(async () => {
      await report(fn);
      router.refresh();
    });

  return (
    <div className="flex flex-col gap-4">
      {items.length === 0 ? (
        <Card>
          <EmptyState
            icon="box"
            title="Add your first product or service"
            description="At least one is needed to publish. Visitors can enquire about each one."
          />
        </Card>
      ) : (
        <ol className="flex flex-col gap-3" aria-label="Products and services">
          {items.map((s, i) => (
            <li key={s.id}>
              <Card className="flex gap-4 p-4">
                {s.image ? (
                  // eslint-disable-next-line @next/next/no-img-element -- pre-sized WebP variants from /media
                  <img
                    src={s.image.url}
                    srcSet={s.image.srcSet}
                    sizes="96px"
                    alt={s.image.alt}
                    className="size-20 flex-none rounded-chip object-cover"
                  />
                ) : (
                  <span className="inline-flex size-20 flex-none items-center justify-center rounded-chip bg-tint text-2xl text-subtle">
                    <Icon name="box" />
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <p className="font-bold text-ink">{s.title}</p>
                  <p className="text-sm font-semibold text-brand">{s.priceText || 'Price on request'}</p>
                  {s.description && <p className="mt-1 line-clamp-2 text-sm text-muted">{s.description}</p>}
                  <div className="mt-2 flex flex-wrap gap-1">
                    <Button size="sm" variant="secondary" onClick={() => setEditing(s)}>
                      Edit
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label={`Move ${s.title} up`}
                      disabled={i === 0 || pending}
                      onClick={() => act(() => moveServiceAction(memberId, s.id, 'up'))}
                    >
                      <Icon name="arrow" className="-rotate-90" />
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label={`Move ${s.title} down`}
                      disabled={i === items.length - 1 || pending}
                      onClick={() => act(() => moveServiceAction(memberId, s.id, 'down'))}
                    >
                      <Icon name="arrow" className="rotate-90" />
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setRemoving(s)}>
                      Delete
                    </Button>
                  </div>
                </div>
              </Card>
            </li>
          ))}
        </ol>
      )}
      {items.length < 30 && (
        <Button className="self-start" onClick={() => setEditing('new')}>
          <Icon name="plus" /> Add product or service
        </Button>
      )}
      {editing && (
        <ServiceSheet
          key={editing === 'new' ? 'new' : editing.id}
          memberId={memberId}
          service={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            router.refresh();
          }}
        />
      )}
      <Dialog
        open={!!removing}
        onClose={() => setRemoving(null)}
        title={`Delete ${removing?.title ?? ''}?`}
        description="It disappears from your draft page. Your live page changes when you publish."
        footer={
          <>
            <Button variant="secondary" onClick={() => setRemoving(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              loading={pending}
              onClick={() => {
                const s = removing;
                setRemoving(null);
                if (s) act(() => deleteServiceAction(memberId, s.id));
              }}
            >
              Delete
            </Button>
          </>
        }
      >
        {null}
      </Dialog>
    </div>
  );
}

function ServiceSheet({
  memberId,
  service,
  onClose,
  onSaved,
}: {
  memberId: number;
  service: Service | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const report = useReport();
  const [v, setV] = useState({
    title: service?.title ?? '',
    description: service?.description ?? '',
    priceText: service?.priceText ?? '',
    imageMediaId: service?.imageMediaId ?? null,
  });
  const [image, setImage] = useState(service?.image ?? null);
  const [uploading, setUploading] = useState(false);
  const [fe, setFe] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <BottomSheet
      open
      onClose={onClose}
      title={service ? 'Edit product or service' : 'Add a product or service'}
      footer={
        <Button
          block
          loading={pending}
          onClick={() =>
            start(async () => {
              const res = await report(() => saveServiceAction(memberId, service?.id ?? null, v));
              if (res.ok) onSaved();
              else {
                setFe(res.fieldErrors ?? {});
                setError(res.fieldErrors ? null : (res.error ?? 'Couldn’t save.'));
              }
            })
          }
        >
          {service ? 'Save changes' : 'Add to my page'}
        </Button>
      }
    >
      <div className="flex flex-col gap-5">
        {error && (
          <p
            role="alert"
            className="rounded-input bg-danger-soft px-4 py-3 text-sm font-semibold text-danger"
          >
            {error}
          </p>
        )}
        <button
          type="button"
          onClick={() => setUploading(true)}
          className="flex aspect-[4/3] w-full items-center justify-center overflow-hidden rounded-card border border-dashed border-line-strong bg-tint text-muted hover:border-brand"
          aria-label={image ? 'Change photo' : 'Add a photo'}
        >
          {image ? (
            // eslint-disable-next-line @next/next/no-img-element -- pre-sized WebP variants from /media
            <img
              src={image.url}
              srcSet={image.srcSet}
              sizes="400px"
              alt={image.alt}
              className="size-full object-cover"
            />
          ) : (
            <span className="flex flex-col items-center gap-1 font-semibold">
              <Icon name="camera" className="text-2xl" /> Add a photo (4:3)
            </span>
          )}
        </button>
        <Field id="sv-title" label="Name" error={fe.title}>
          <Input
            id="sv-title"
            value={v.title}
            maxLength={120}
            invalid={!!fe.title}
            onChange={(e) => setV({ ...v, title: e.target.value })}
          />
        </Field>
        <Field
          id="sv-price"
          label="Price"
          optional
          hint="E.g. “₹2,500 onwards”. Leave empty for “Price on request”."
          error={fe.priceText}
        >
          <Input
            id="sv-price"
            value={v.priceText}
            maxLength={60}
            onChange={(e) => setV({ ...v, priceText: e.target.value })}
          />
        </Field>
        <Field id="sv-desc" label="Description" optional error={fe.description}>
          <Textarea
            id="sv-desc"
            value={v.description}
            maxLength={600}
            className="min-h-24"
            onChange={(e) => setV({ ...v, description: e.target.value })}
          />
        </Field>
      </div>
      <ImageUploader
        kind="service"
        memberId={memberId}
        label="Service photo"
        open={uploading}
        onClose={() => setUploading(false)}
        onUploaded={(img) => {
          setV((x) => ({ ...x, imageMediaId: img.id }));
          setImage({ url: img.url, srcSet: img.srcSet, alt: '' });
        }}
      />
    </BottomSheet>
  );
}

/* ── Contact and location ────────────────────────────────────────────────────────── */

type Hours = { day: number; open: string; close: string; closed: boolean };
const DAYS = [1, 2, 3, 4, 5, 6, 0];
const DAY_NAME = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function ContactEditor({
  memberId,
  initial,
}: {
  memberId: number;
  initial: {
    address: {
      line1: string;
      line2: string;
      area: string;
      city: string;
      state: string;
      pincode: string;
      mapUrl: string;
    };
    hours: Hours[];
  };
}) {
  const [v, setV] = useState(() => ({
    ...initial,
    hours: DAYS.map(
      (day) =>
        initial.hours.find((h) => h.day === day) ?? { day, open: '10:00', close: '19:00', closed: day === 0 },
    ),
  }));
  const state = useAutosave(v, (d) => saveSectionAction(memberId, 'contact', d));
  const fe = state.fieldErrors;
  const a = v.address;
  const setA = (p: Partial<typeof a>) => setV({ ...v, address: { ...a, ...p } });
  const setH = (day: number, p: Partial<Hours>) =>
    setV({ ...v, hours: v.hours.map((h) => (h.day === day ? { ...h, ...p } : h)) });
  return (
    <div className="flex flex-col gap-5">
      <Group title="Address" hint="Shown with a map and a Directions button.">
        <Field id="ct-line1" label="Address line 1" error={err(fe, 'address.line1')}>
          <Input
            id="ct-line1"
            autoComplete="address-line1"
            maxLength={160}
            value={a.line1}
            onChange={(e) => setA({ line1: e.target.value })}
          />
        </Field>
        <Field id="ct-line2" label="Address line 2" optional>
          <Input
            id="ct-line2"
            autoComplete="address-line2"
            maxLength={160}
            value={a.line2}
            onChange={(e) => setA({ line2: e.target.value })}
          />
        </Field>
        <Grid>
          <Field id="ct-area" label="Area" optional>
            <Input
              id="ct-area"
              maxLength={80}
              value={a.area}
              onChange={(e) => setA({ area: e.target.value })}
            />
          </Field>
          <Field id="ct-city" label="City" error={err(fe, 'address.city')}>
            <Input
              id="ct-city"
              autoComplete="address-level2"
              maxLength={80}
              value={a.city}
              onChange={(e) => setA({ city: e.target.value })}
            />
          </Field>
          <Field id="ct-state" label="State" optional>
            <Input
              id="ct-state"
              autoComplete="address-level1"
              maxLength={80}
              value={a.state}
              onChange={(e) => setA({ state: e.target.value })}
            />
          </Field>
          <Field id="ct-pin" label="PIN code" optional error={err(fe, 'address.pincode')}>
            <Input
              id="ct-pin"
              inputMode="numeric"
              autoComplete="postal-code"
              maxLength={6}
              value={a.pincode}
              invalid={!!err(fe, 'address.pincode')}
              onChange={(e) => setA({ pincode: e.target.value.replace(/\D/g, '') })}
            />
          </Field>
        </Grid>
        <Field
          id="ct-map"
          label="Google Maps link"
          optional
          hint="In Google Maps tap Share → Copy link, then paste it here."
          error={err(fe, 'address.mapUrl')}
        >
          <Input
            id="ct-map"
            type="url"
            inputMode="url"
            icon="pin"
            value={a.mapUrl}
            invalid={!!err(fe, 'address.mapUrl')}
            onChange={(e) => setA({ mapUrl: e.target.value })}
          />
        </Field>
      </Group>
      <Group title="Business hours">
        <ul className="flex flex-col divide-y divide-line" aria-label="Business hours">
          {v.hours.map((h, i) => (
            <li key={h.day} className="flex flex-wrap items-center gap-3 py-3">
              <span className="w-24 font-semibold text-ink">{DAY_NAME[h.day]}</span>
              <Switch
                id={`hr-open-${h.day}`}
                label={h.closed ? 'Closed' : 'Open'}
                checked={!h.closed}
                onChange={(e) => setH(h.day, { closed: !e.target.checked })}
                className="w-28 min-h-9"
              />
              {!h.closed && (
                <span className="flex items-center gap-2">
                  <input
                    type="time"
                    aria-label={`${DAY_NAME[h.day]} opens`}
                    value={h.open}
                    onChange={(e) => setH(h.day, { open: e.target.value })}
                    className="min-h-10 rounded-input border border-line-strong bg-tint px-2 text-ink"
                  />
                  <span className="text-muted">to</span>
                  <input
                    type="time"
                    aria-label={`${DAY_NAME[h.day]} closes`}
                    value={h.close}
                    onChange={(e) => setH(h.day, { close: e.target.value })}
                    className="min-h-10 rounded-input border border-line-strong bg-tint px-2 text-ink"
                  />
                </span>
              )}
              {err(fe, `hours.${i}`) && (
                <span className="w-full text-[13px] font-semibold text-danger">{err(fe, `hours.${i}`)}</span>
              )}
            </li>
          ))}
        </ul>
      </Group>
    </div>
  );
}

/* ── Search and sharing (FR-SEO-002, FR-SEO-009) ──────────────────────────────────────── */

function Counter({ value, max }: { value: string; max: number }) {
  return (
    <span
      className={`text-[12.5px] tabular-nums ${value.length > max ? 'font-bold text-danger' : 'text-muted'}`}
    >
      {value.length}/{max}
    </span>
  );
}

/** Own wording for the summary block and search snippet; empty fields use the automatic text. */
export function SeoEditor({
  memberId,
  initial,
  auto,
  url,
}: {
  memberId: number;
  initial: { summary: string; seoTitle: string; seoDescription: string };
  auto: { summary: string; title: string; description: string };
  url: string;
}) {
  const [v, setV] = useState(initial);
  const state = useAutosave(v, (d) => saveSectionAction(memberId, 'seo', d));
  const fe = state.fieldErrors;
  const title = v.seoTitle.trim() || auto.title;
  const description = v.seoDescription.trim() || auto.description;
  return (
    <>
      <Group
        title="In short"
        hint="A few plain sentences at the top of your page: who you are, what you do, where and for whom. Search engines and AI assistants quote this."
      >
        <Field
          id="seo-summary"
          label="Summary"
          optional
          hint="Leave empty to use the automatic summary shown in grey."
          error={err(fe, 'summary')}
        >
          <Textarea
            id="seo-summary"
            rows={4}
            maxLength={600}
            placeholder={auto.summary}
            value={v.summary}
            invalid={!!err(fe, 'summary')}
            onChange={(e) => setV({ ...v, summary: e.target.value })}
          />
        </Field>
      </Group>
      <Group
        title="Search results"
        hint="How your page appears on Google. Empty fields use the chapter’s automatic wording."
      >
        <Field id="seo-title" label="Search title" optional error={err(fe, 'seoTitle')}>
          <Input
            id="seo-title"
            maxLength={60}
            placeholder={auto.title}
            value={v.seoTitle}
            invalid={!!err(fe, 'seoTitle')}
            onChange={(e) => setV({ ...v, seoTitle: e.target.value })}
          />
        </Field>
        <div className="-mt-3 flex justify-end">
          <Counter value={v.seoTitle} max={60} />
        </div>
        <Field id="seo-desc" label="Search description" optional error={err(fe, 'seoDescription')}>
          <Textarea
            id="seo-desc"
            rows={3}
            maxLength={160}
            placeholder={auto.description}
            value={v.seoDescription}
            invalid={!!err(fe, 'seoDescription')}
            onChange={(e) => setV({ ...v, seoDescription: e.target.value })}
          />
        </Field>
        <div className="-mt-3 flex justify-end">
          <Counter value={v.seoDescription} max={160} />
        </div>
        <div aria-label="Search result preview" className="rounded-card border border-line bg-tint p-4">
          <p className="truncate text-[13px] text-muted">{url.replace(/^https?:\/\//, '')}</p>
          <p className="mt-0.5 text-[18px] leading-snug text-brand-2">{title}</p>
          <p className="mt-1 text-[14px] leading-relaxed text-ink">{description}</p>
        </div>
      </Group>
    </>
  );
}
