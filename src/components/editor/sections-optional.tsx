'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { ImageUploader } from '@/components/app/image-uploader';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Switch } from '@/components/ui/controls';
import { EmptyState } from '@/components/ui/feedback';
import { Field, Input, Select, Textarea } from '@/components/ui/field';
import { Icon } from '@/components/ui/icon';
import { BottomSheet, Dialog } from '@/components/ui/overlay';
import { StatusPill } from '@/components/ui/pills';
import { MAX_PDF_BYTES } from '@/lib/media-kinds';
import {
  deleteTestimonialAction,
  saveFaqAction,
  saveOptionalAction,
  saveSocialAction,
  saveTestimonialAction,
} from '@/server/actions/page';
import { useAutosave, useReport } from './autosave';
import { SortableList } from './sortable';

type File = { url: string; srcSet: string; alt: string };
const err = (fe: Record<string, string> | undefined, k: string) => fe?.[k];
const uid = () => Math.random().toString(36).slice(2);

function Group({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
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

function SaveError({ state }: { state: { error?: string; fieldErrors?: Record<string, string> } }) {
  if (!state.error) return null;
  const details = Object.values(state.fieldErrors ?? {});
  return (
    <p role="alert" className="rounded-input bg-danger-soft px-4 py-3 text-sm font-semibold text-danger">
      {details.length ? details.join(' · ') : state.error}
    </p>
  );
}

/* ── Gallery (FR-SITE-008) ───────────────────────────────────────────────────────── */

type GalleryItem = { key: string; mediaId?: number; video?: string; caption: string };

export function GalleryEditor({
  memberId,
  initial,
  files,
  limit,
}: {
  memberId: number;
  initial: { mediaId?: number; video?: string; caption?: string }[];
  files: Record<number, File>;
  limit: number;
}) {
  const [items, setItems] = useState<GalleryItem[]>(
    initial.map((i) => ({ ...i, caption: i.caption ?? '', key: uid() })),
  );
  const [thumbs, setThumbs] = useState(files);
  const [uploading, setUploading] = useState(false);
  const [video, setVideo] = useState('');
  const state = useAutosave(items, (list) =>
    saveOptionalAction(memberId, 'gallery', {
      items: list.map((i) =>
        i.mediaId ? { mediaId: i.mediaId, caption: i.caption } : { video: i.video, caption: i.caption },
      ),
    }),
  );
  const full = items.length >= limit;
  return (
    <Group
      title="Gallery"
      hint={`Photos of your work, team or place, and YouTube or Instagram videos. ${items.length} of ${limit}.`}
    >
      <SaveError state={state} />
      {items.length === 0 ? (
        <EmptyState
          icon="image"
          title="No photos yet"
          description="Add a few: visitors trust what they can see."
        />
      ) : (
        <SortableList
          label="Gallery items"
          items={items}
          keyOf={(i) => i.key}
          labelOf={(i) => i.caption || (i.video ? 'Video' : 'Photo')}
          onReorder={setItems}
          render={(i, handle) => (
            <div className="flex items-center gap-3 rounded-card border border-line bg-surface p-2">
              {handle}
              {i.mediaId && thumbs[i.mediaId] ? (
                // eslint-disable-next-line @next/next/no-img-element -- pre-sized WebP variants from /media
                <img
                  src={thumbs[i.mediaId]?.url}
                  srcSet={thumbs[i.mediaId]?.srcSet}
                  sizes="80px"
                  alt={thumbs[i.mediaId]?.alt}
                  className="size-16 flex-none rounded-chip object-cover"
                />
              ) : (
                <span className="inline-flex size-16 flex-none items-center justify-center rounded-chip bg-ink text-2xl text-white">
                  <Icon name="play" />
                </span>
              )}
              <input
                aria-label="Caption"
                placeholder="Caption (optional)"
                maxLength={140}
                value={i.caption}
                onChange={(e) =>
                  setItems(items.map((x) => (x.key === i.key ? { ...x, caption: e.target.value } : x)))
                }
                className="min-h-11 min-w-0 flex-1 rounded-input border border-line-strong bg-tint px-3 text-[15px] text-ink focus:border-brand-2 focus:bg-surface focus:outline-none"
              />
              <Button
                size="sm"
                variant="ghost"
                aria-label="Remove"
                onClick={() => setItems(items.filter((x) => x.key !== i.key))}
              >
                <Icon name="close" />
              </Button>
            </div>
          )}
        />
      )}
      {full ? (
        <p
          role="status"
          className="rounded-input bg-accent-soft px-4 py-3 text-sm font-semibold text-warning"
        >
          The gallery holds up to {limit} items. Remove one to add another.
        </p>
      ) : (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <Button variant="secondary" onClick={() => setUploading(true)}>
            <Icon name="camera" /> Add photo
          </Button>
          <div className="flex flex-1 gap-2">
            <Input
              aria-label="YouTube or Instagram link"
              placeholder="Paste a YouTube or Instagram link"
              type="url"
              inputMode="url"
              value={video}
              onChange={(e) => setVideo(e.target.value)}
            />
            <Button
              variant="secondary"
              disabled={!/^https:\/\//.test(video)}
              onClick={() => {
                setItems([...items, { key: uid(), video: video.trim(), caption: '' }]);
                setVideo('');
              }}
            >
              Add
            </Button>
          </div>
        </div>
      )}
      <ImageUploader
        kind="gallery"
        memberId={memberId}
        label="Gallery photo"
        open={uploading}
        onClose={() => setUploading(false)}
        onUploaded={(img) => {
          setThumbs((t) => ({ ...t, [img.id]: { url: img.url, srcSet: img.srcSet, alt: '' } }));
          setItems((list) => [...list, { key: uid(), mediaId: img.id, caption: '' }]);
        }}
      />
    </Group>
  );
}

/* ── Who I want to meet ──────────────────────────────────────────────────────────── */

export function MeetEditor({
  memberId,
  initial,
}: {
  memberId: number;
  initial: { idealClient?: string; idealPartner?: string; asks?: string[]; keywords?: string[] };
}) {
  const [v, setV] = useState({
    idealClient: initial.idealClient ?? '',
    idealPartner: initial.idealPartner ?? '',
    asks: [0, 1, 2].map((i) => initial.asks?.[i] ?? ''),
    keywords: (initial.keywords ?? []).join(', '),
  });
  const state = useAutosave(v, (d) =>
    saveOptionalAction(memberId, 'who_i_want_to_meet', {
      ...d,
      keywords: d.keywords
        .split(',')
        .map((k) => k.trim())
        .filter(Boolean),
    }),
  );
  return (
    <Group title="Who I want to meet" hint="Helps other members send you the right referrals.">
      <SaveError state={state} />
      <Field
        id="wm-client"
        label="My ideal client"
        optional
        hint="E.g. “Families building their first home in Vadodara”."
      >
        <Textarea
          id="wm-client"
          maxLength={300}
          value={v.idealClient}
          className="min-h-20"
          onChange={(e) => setV({ ...v, idealClient: e.target.value })}
        />
      </Field>
      <Field
        id="wm-partner"
        label="My ideal referral partner"
        optional
        hint="E.g. “Real-estate agents, civil contractors”."
      >
        <Textarea
          id="wm-partner"
          maxLength={300}
          value={v.idealPartner}
          className="min-h-20"
          onChange={(e) => setV({ ...v, idealPartner: e.target.value })}
        />
      </Field>
      {v.asks.map((a, i) => (
        <Field key={i} id={`wm-ask-${i}`} label={`Referral ask ${i + 1}`} optional>
          <Input
            id={`wm-ask-${i}`}
            maxLength={160}
            value={a}
            onChange={(e) => setV({ ...v, asks: v.asks.map((x, j) => (j === i ? e.target.value : x)) })}
          />
        </Field>
      ))}
      <Field
        id="wm-keywords"
        label="Keywords"
        optional
        hint="Separate with commas: interiors, modular kitchen, renovation"
        error={err(state.fieldErrors, 'keywords')}
      >
        <Input
          id="wm-keywords"
          value={v.keywords}
          onChange={(e) => setV({ ...v, keywords: e.target.value })}
        />
      </Field>
    </Group>
  );
}

/* ── Testimonials (FR-SITE-009) ──────────────────────────────────────────────────── */

type Testimonial = {
  id: number;
  authorName: string;
  company: string | null;
  quote: string;
  rating: number | null;
  status: 'pending' | 'approved' | 'rejected';
};

const T_STATUS = {
  pending: { pill: 'pending', text: 'Waiting for LT approval' },
  approved: { pill: 'active', text: 'Approved' },
  rejected: { pill: 'expired', text: 'Not approved' },
} as const;

export function TestimonialsEditor({ memberId, items }: { memberId: number; items: Testimonial[] }) {
  const router = useRouter();
  const report = useReport();
  const [editing, setEditing] = useState<Testimonial | 'new' | null>(null);
  const [removing, setRemoving] = useState<Testimonial | null>(null);
  const [pending, start] = useTransition();
  return (
    <Group
      title="Testimonials"
      hint="What clients say about you. The LT approves each one before it shows on your page."
    >
      {items.length === 0 ? (
        <EmptyState icon="quote" title="No testimonials yet" description="Add a quote from a happy client." />
      ) : (
        <ul className="flex flex-col gap-3" aria-label="Testimonials">
          {items.map((t) => (
            <li key={t.id} className="rounded-card border border-line p-4">
              <p className="text-ink">“{t.quote}”</p>
              <p className="mt-2 text-sm font-semibold text-muted">
                {t.authorName}
                {t.company ? `, ${t.company}` : ''}
                {t.rating ? ` · ${'★'.repeat(t.rating)}` : ''}
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <StatusPill status={T_STATUS[t.status].pill}>{T_STATUS[t.status].text}</StatusPill>
                <Button size="sm" variant="secondary" onClick={() => setEditing(t)}>
                  Edit
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setRemoving(t)}>
                  Delete
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <Button className="self-start" onClick={() => setEditing('new')}>
        <Icon name="plus" /> Add a testimonial
      </Button>
      {editing && (
        <TestimonialSheet
          memberId={memberId}
          item={editing === 'new' ? null : editing}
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
        title="Delete this testimonial?"
        footer={
          <>
            <Button variant="secondary" onClick={() => setRemoving(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              loading={pending}
              onClick={() => {
                const t = removing;
                setRemoving(null);
                if (t)
                  start(async () => {
                    await report(() => deleteTestimonialAction(memberId, t.id));
                    router.refresh();
                  });
              }}
            >
              Delete
            </Button>
          </>
        }
      >
        {null}
      </Dialog>
    </Group>
  );
}

function TestimonialSheet({
  memberId,
  item,
  onClose,
  onSaved,
}: {
  memberId: number;
  item: Testimonial | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const report = useReport();
  const [v, setV] = useState({
    authorName: item?.authorName ?? '',
    company: item?.company ?? '',
    quote: item?.quote ?? '',
    rating: item?.rating ? String(item.rating) : '',
  });
  const [fe, setFe] = useState<Record<string, string>>({});
  const [pending, start] = useTransition();
  return (
    <BottomSheet
      open
      onClose={onClose}
      title={item ? 'Edit testimonial' : 'Add a testimonial'}
      description={
        item?.status === 'approved'
          ? 'Editing sends it back to the LT for approval.'
          : 'The LT approves it before it shows.'
      }
      footer={
        <Button
          block
          loading={pending}
          onClick={() =>
            start(async () => {
              const res = await report(() =>
                saveTestimonialAction(memberId, item?.id ?? null, {
                  ...v,
                  rating: v.rating ? Number(v.rating) : null,
                }),
              );
              if (res.ok) onSaved();
              else setFe(res.fieldErrors ?? { quote: res.error ?? 'Couldn’t save.' });
            })
          }
        >
          Save for approval
        </Button>
      }
    >
      <div className="flex flex-col gap-5">
        <Field id="tm-quote" label="What they said" error={fe.quote}>
          <Textarea
            id="tm-quote"
            maxLength={800}
            className="min-h-28"
            value={v.quote}
            invalid={!!fe.quote}
            onChange={(e) => setV({ ...v, quote: e.target.value })}
          />
        </Field>
        <Field id="tm-name" label="Their name" error={fe.authorName}>
          <Input
            id="tm-name"
            maxLength={120}
            value={v.authorName}
            invalid={!!fe.authorName}
            onChange={(e) => setV({ ...v, authorName: e.target.value })}
          />
        </Field>
        <Field id="tm-company" label="Company" optional>
          <Input
            id="tm-company"
            maxLength={160}
            value={v.company}
            onChange={(e) => setV({ ...v, company: e.target.value })}
          />
        </Field>
        <Field id="tm-rating" label="Rating" optional>
          <Select id="tm-rating" value={v.rating} onChange={(e) => setV({ ...v, rating: e.target.value })}>
            <option value="">No rating</option>
            {[5, 4, 3, 2, 1].map((n) => (
              <option key={n} value={n}>
                {'★'.repeat(n)} ({n})
              </option>
            ))}
          </Select>
        </Field>
      </div>
    </BottomSheet>
  );
}

/* ── Certificates and awards ─────────────────────────────────────────────────────── */

type Cert = {
  key: string;
  kind: 'certificate' | 'award' | 'registration';
  title: string;
  issuer: string;
  year: string;
  number: string;
  mediaId?: number;
};

export function CertificatesEditor({
  memberId,
  initial,
  files,
}: {
  memberId: number;
  initial: {
    kind: Cert['kind'];
    title: string;
    issuer?: string;
    year?: number;
    number?: string;
    mediaId?: number;
  }[];
  files: Record<number, File>;
}) {
  const [items, setItems] = useState<Cert[]>(
    initial.map((c) => ({
      ...c,
      key: uid(),
      issuer: c.issuer ?? '',
      year: c.year ? String(c.year) : '',
      number: c.number ?? '',
    })),
  );
  const [thumbs, setThumbs] = useState(files);
  const [uploadFor, setUploadFor] = useState<string | null>(null);
  const state = useAutosave(items, (list) =>
    saveOptionalAction(memberId, 'certificates', {
      items: list
        .filter((c) => c.title.trim())
        .map((c) => ({
          kind: c.kind,
          title: c.title,
          issuer: c.issuer,
          number: c.number,
          mediaId: c.mediaId,
          year: c.year ? Number(c.year) : undefined,
        })),
    }),
  );
  const set = (key: string, p: Partial<Cert>) =>
    setItems(items.map((c) => (c.key === key ? { ...c, ...p } : c)));
  return (
    <Group title="Certificates and awards" hint="ISO, awards, GST, MSME / Udyam and other registrations.">
      <SaveError state={state} />
      {items.map((c, i) => (
        <div key={c.key} className="flex flex-col gap-4 rounded-card border border-line p-4">
          <div className="flex gap-4">
            <button
              type="button"
              onClick={() => setUploadFor(c.key)}
              aria-label={c.mediaId ? 'Change image' : 'Add an image'}
              className="flex size-20 flex-none items-center justify-center overflow-hidden rounded-chip border border-dashed border-line-strong bg-tint text-muted"
            >
              {c.mediaId && thumbs[c.mediaId] ? (
                // eslint-disable-next-line @next/next/no-img-element -- pre-sized WebP variants from /media
                <img
                  src={thumbs[c.mediaId]?.url}
                  alt={thumbs[c.mediaId]?.alt}
                  className="size-full object-cover"
                />
              ) : (
                <Icon name="camera" className="text-xl" />
              )}
            </button>
            <div className="flex min-w-0 flex-1 flex-col gap-3">
              <Field id={`ce-kind-${i}`} label="Type">
                <Select
                  id={`ce-kind-${i}`}
                  value={c.kind}
                  onChange={(e) => set(c.key, { kind: e.target.value as Cert['kind'] })}
                >
                  <option value="certificate">Certificate</option>
                  <option value="award">Award</option>
                  <option value="registration">Registration (GST, MSME…)</option>
                </Select>
              </Field>
            </div>
          </div>
          <Field id={`ce-title-${i}`} label="Name" error={err(state.fieldErrors, `items.${i}.title`)}>
            <Input
              id={`ce-title-${i}`}
              maxLength={140}
              value={c.title}
              onChange={(e) => set(c.key, { title: e.target.value })}
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field id={`ce-issuer-${i}`} label="Issued by" optional>
              <Input
                id={`ce-issuer-${i}`}
                maxLength={120}
                value={c.issuer}
                onChange={(e) => set(c.key, { issuer: e.target.value })}
              />
            </Field>
            <Field
              id={`ce-year-${i}`}
              label="Year"
              optional
              error={err(state.fieldErrors, `items.${i}.year`)}
            >
              <Input
                id={`ce-year-${i}`}
                inputMode="numeric"
                maxLength={4}
                value={c.year}
                onChange={(e) => set(c.key, { year: e.target.value.replace(/\D/g, '') })}
              />
            </Field>
          </div>
          {c.kind === 'registration' && (
            <Field id={`ce-number-${i}`} label="Number" optional hint="E.g. your GSTIN or Udyam number.">
              <Input
                id={`ce-number-${i}`}
                maxLength={60}
                value={c.number}
                onChange={(e) => set(c.key, { number: e.target.value })}
              />
            </Field>
          )}
          <Button
            size="sm"
            variant="ghost"
            className="self-start"
            onClick={() => setItems(items.filter((x) => x.key !== c.key))}
          >
            Remove
          </Button>
        </div>
      ))}
      <Button
        variant="secondary"
        className="self-start"
        onClick={() =>
          setItems([
            ...items,
            { key: uid(), kind: 'certificate', title: '', issuer: '', year: '', number: '' },
          ])
        }
      >
        <Icon name="plus" /> Add one
      </Button>
      <ImageUploader
        kind="certificate"
        memberId={memberId}
        label="Certificate image"
        open={!!uploadFor}
        onClose={() => setUploadFor(null)}
        onUploaded={(img) => {
          const key = uploadFor;
          setThumbs((t) => ({ ...t, [img.id]: { url: img.url, srcSet: img.srcSet, alt: '' } }));
          setItems((list) => list.map((c) => (c.key === key ? { ...c, mediaId: img.id } : c)));
        }}
      />
    </Group>
  );
}

/* ── Brochure and downloads (PDF) ────────────────────────────────────────────────── */

export function DownloadsEditor({
  memberId,
  initial,
  files,
}: {
  memberId: number;
  initial: { title: string; mediaId: number }[];
  files: Record<number, File>;
}) {
  const [items, setItems] = useState(initial.map((d) => ({ ...d, key: uid() })));
  const [title, setTitle] = useState('');
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const state = useAutosave(items, (list) =>
    saveOptionalAction(memberId, 'downloads', {
      items: list.map(({ title: t, mediaId }) => ({ title: t, mediaId })),
    }),
  );

  function upload(file: globalThis.File | undefined) {
    setError(null);
    if (!file) return;
    if (file.size > MAX_PDF_BYTES) return setError('PDFs can be up to 20 MB.');
    if (title.trim().length < 2) return setError('Give the PDF a title first.');
    const fd = new FormData();
    fd.append('file', file);
    fd.append('meta', JSON.stringify({ kind: 'pdf', title: title.trim(), memberId }));
    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/media');
    xhr.upload.onprogress = (e) => e.lengthComputable && setProgress(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => {
      setProgress(null);
      const body = (() => {
        try {
          return JSON.parse(xhr.responseText) as { id?: number; error?: string };
        } catch {
          return {};
        }
      })();
      if (xhr.status === 201 && body.id) {
        setItems((list) => [...list, { key: uid(), title: title.trim(), mediaId: body.id as number }]);
        setTitle('');
      } else setError(body.error ?? 'The upload failed. Try again.');
    };
    xhr.onerror = () => {
      setProgress(null);
      setError('The upload failed. Check your connection and try again.');
    };
    setProgress(0);
    xhr.send(fd);
  }

  return (
    <Group
      title="Brochure and downloads"
      hint="PDFs visitors can open: brochure, catalogue, price list. Up to 10, 20 MB each."
    >
      <SaveError state={state} />
      {items.length > 0 && (
        <ul className="flex flex-col divide-y divide-line" aria-label="Downloads">
          {items.map((d) => (
            <li key={d.key} className="flex items-center gap-3 py-3">
              <span className="inline-flex size-10 flex-none items-center justify-center rounded-chip bg-danger-soft text-xs font-extrabold text-danger">
                PDF
              </span>
              <a
                href={files[d.mediaId]?.url ?? '#'}
                target="_blank"
                rel="noopener"
                className="min-w-0 flex-1 truncate font-semibold text-ink hover:text-brand"
              >
                {d.title}
              </a>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setItems(items.filter((x) => x.key !== d.key))}
              >
                Remove
              </Button>
            </li>
          ))}
        </ul>
      )}
      {error && (
        <p role="alert" className="rounded-input bg-danger-soft px-4 py-3 text-sm font-semibold text-danger">
          {error}
        </p>
      )}
      {items.length < 10 && (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1">
            <Field id="dl-title" label="Title" hint="E.g. “Company profile 2026”">
              <Input id="dl-title" maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} />
            </Field>
          </div>
          <label className="inline-flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-full border border-line-strong bg-surface px-5 font-bold text-brand hover:bg-tint">
            <Icon name="plus" /> {progress !== null ? `Uploading… ${progress}%` : 'Choose PDF'}
            <input
              type="file"
              accept="application/pdf,.pdf"
              className="sr-only"
              aria-label="Choose PDF"
              onChange={(e) => {
                upload(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
          </label>
        </div>
      )}
    </Group>
  );
}

/* ── FAQ (FR-SEO-008) ────────────────────────────────────────────────────────────── */

export function FaqEditor({ memberId, initial }: { memberId: number; initial: { q: string; a: string }[] }) {
  const [items, setItems] = useState(initial.map((f) => ({ ...f, key: uid() })));
  const state = useAutosave(items, (list) =>
    saveFaqAction(
      memberId,
      list.filter((f) => f.q.trim() || f.a.trim()).map(({ q, a }) => ({ q, a })),
    ),
  );
  return (
    <Group
      title="Questions and answers"
      hint="Questions clients often ask. They also help you show up in Google and AI answers."
    >
      <SaveError state={state} />
      {items.map((f, i) => (
        <div key={f.key} className="flex flex-col gap-3 rounded-card border border-line p-4">
          <Field id={`faq-q-${i}`} label={`Question ${i + 1}`} error={err(state.fieldErrors, `${i}.q`)}>
            <Input
              id={`faq-q-${i}`}
              maxLength={200}
              value={f.q}
              onChange={(e) =>
                setItems(items.map((x) => (x.key === f.key ? { ...x, q: e.target.value } : x)))
              }
            />
          </Field>
          <Field id={`faq-a-${i}`} label="Answer" error={err(state.fieldErrors, `${i}.a`)}>
            <Textarea
              id={`faq-a-${i}`}
              maxLength={1000}
              className="min-h-20"
              value={f.a}
              onChange={(e) =>
                setItems(items.map((x) => (x.key === f.key ? { ...x, a: e.target.value } : x)))
              }
            />
          </Field>
          <Button
            size="sm"
            variant="ghost"
            className="self-start"
            onClick={() => setItems(items.filter((x) => x.key !== f.key))}
          >
            Remove
          </Button>
        </div>
      ))}
      {items.length < 15 && (
        <Button
          variant="secondary"
          className="self-start"
          onClick={() => setItems([...items, { key: uid(), q: '', a: '' }])}
        >
          <Icon name="plus" /> Add a question
        </Button>
      )}
    </Group>
  );
}

/* ── Social links ────────────────────────────────────────────────────────────────── */

export function SocialEditor({
  memberId,
  platforms,
  initial,
}: {
  memberId: number;
  platforms: { key: string; label: string }[];
  initial: { platform: string; url: string }[];
}) {
  const [v, setV] = useState<Record<string, string>>(
    Object.fromEntries(platforms.map((p) => [p.key, initial.find((l) => l.platform === p.key)?.url ?? ''])),
  );
  const filled = platforms.filter((p) => v[p.key]?.trim());
  const state = useAutosave(v, (d) =>
    saveSocialAction(
      memberId,
      platforms.filter((p) => d[p.key]?.trim()).map((p) => ({ platform: p.key, url: d[p.key]?.trim() })),
    ),
  );
  const errorFor = (key: string) => err(state.fieldErrors, `${filled.findIndex((p) => p.key === key)}.url`);
  return (
    <Group title="Social links" hint="Paste the full link to each profile (https://…).">
      {platforms.map((p) => (
        <Field key={p.key} id={`so-${p.key}`} label={p.label} optional error={errorFor(p.key)}>
          <Input
            id={`so-${p.key}`}
            type="url"
            inputMode="url"
            value={v[p.key] ?? ''}
            invalid={!!errorFor(p.key)}
            onChange={(e) => setV({ ...v, [p.key]: e.target.value })}
          />
        </Field>
      ))}
    </Group>
  );
}

/* ── Payments (FR-SITE-011) ──────────────────────────────────────────────────────── */

export function PaymentsEditor({
  memberId,
  initial,
}: {
  memberId: number;
  initial: { upiId?: string; payeeName?: string; bankOnRequest?: boolean };
}) {
  const [v, setV] = useState({
    upiId: initial.upiId ?? '',
    payeeName: initial.payeeName ?? '',
    bankOnRequest: !!initial.bankOnRequest,
  });
  const state = useAutosave(v, (d) => saveOptionalAction(memberId, 'payments', d));
  return (
    <Group title="Payments" hint="Your page shows a UPI QR code that visitors can scan to pay you.">
      <Field
        id="pay-upi"
        label="UPI ID"
        hint="E.g. shahinteriors@okhdfcbank"
        error={err(state.fieldErrors, 'upiId')}
      >
        <Input
          id="pay-upi"
          autoCapitalize="none"
          autoCorrect="off"
          maxLength={60}
          value={v.upiId}
          invalid={!!err(state.fieldErrors, 'upiId')}
          onChange={(e) => setV({ ...v, upiId: e.target.value })}
        />
      </Field>
      <Field id="pay-name" label="Name shown when paying" optional>
        <Input
          id="pay-name"
          maxLength={80}
          value={v.payeeName}
          onChange={(e) => setV({ ...v, payeeName: e.target.value })}
        />
      </Field>
      <Switch
        id="pay-bank"
        label="Bank details on request"
        description="Shows “Ask for bank details” (it opens the enquiry form). Account numbers are never put on the page."
        checked={v.bankOnRequest}
        onChange={(e) => setV({ ...v, bankOnRequest: e.target.checked })}
      />
    </Group>
  );
}
