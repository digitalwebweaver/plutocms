import type { Route } from 'next';
import { notFound } from 'next/navigation';
import { AppBar, AppPage } from '@/components/app/app-shell';
import { CompletenessMeter } from '@/components/app/completeness-meter';
import type { IconName } from '@/components/ui/icon';
import { getDb } from '@/db';
import { getSetting } from '@/server/settings';
import type { Actor } from '@/server/auth/actor';
import { CORE_SECTIONS, loadEditor, type SectionType } from '@/server/services/page-editor';
import { LAYOUT, loadOptional, pageLayout, SOCIAL_PLATFORMS } from '@/server/services/page-sections';
import { listVersions, publishState } from '@/server/services/publishing';
import { memberBadges } from '@/server/services/teams';
import { formatDateTime } from '@/lib/format';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/feedback';
import { LayoutList } from './layout-list';
import { PreviewFrame } from './preview-frame';
import { PublishBar, RestoreButton } from './publish-bar';
import {
  CertificatesEditor,
  DownloadsEditor,
  FaqEditor,
  GalleryEditor,
  MeetEditor,
  PaymentsEditor,
  SocialEditor,
  TestimonialsEditor,
} from './sections-optional';
import { EditingBanner, EditorScreen } from './autosave';
import {
  AboutBusinessEditor,
  AboutMemberEditor,
  ContactEditor,
  HeroEditor,
  QuickActionsEditor,
  SeoEditor,
  ServicesEditor,
} from './sections';
import { memberSeo } from '@/server/seo/member';
import { chapterName } from '@/server/services/email-copy';
import { pageLink } from '@/server/services/share';
import { ListGroup, ListRow } from '@/components/ui/list-group';

/**
 * Page editor screens (FR-APP-004, FR-APP-017), shared by the member's own "My Page" (/app/page) and the
 * LT editing a member (/lt/members/[id]/page). `base` is where the section list lives.
 */

type Data = Awaited<ReturnType<typeof loadEditor>>;
type Opt = Awaited<ReturnType<typeof loadOptional>>;

const ICONS: Record<string, IconName> = {
  quick_actions: 'phone',
  about_business: 'briefcase',
  about_member: 'award',
  services: 'box',
  gallery: 'image',
  who_i_want_to_meet: 'handshake',
  testimonials: 'quote',
  certificates: 'shield',
  downloads: 'inbox',
  faq: 'info',
  social: 'share',
  contact: 'pin',
  payments: 'rupee',
};

export async function PageOverview({
  actor,
  memberId,
  base,
  back,
  banner,
}: {
  actor: Actor;
  memberId: number;
  base: string;
  back?: Route;
  banner?: string;
}) {
  const [data, layout] = await Promise.all([
    loadEditor(getDb(), actor, memberId),
    pageLayout(getDb(), actor, memberId),
  ]);
  const state = await publishState(getDb(), actor, memberId);
  return (
    <>
      <AppBar title={banner ? data.identity.name : 'My Page'} back={back} />
      {banner && <EditingBanner text={banner} />}
      <AppPage
        title={data.identity.businessName}
        subtitle="Edit one section at a time. Changes save to your draft as you type."
      >
        <div className="flex max-w-3xl flex-col gap-5">
          <PublishBar
            memberId={memberId}
            base={base}
            live={state.live}
            changed={state.changed}
            pendingApproval={state.pendingApproval}
          />
          <CompletenessMeter
            percent={state.completeness.percent}
            tips={state.completeness.tips
              .slice(0, 3)
              .map((t) => ({ label: t.label, href: `${base}/${t.section}` as Route }))}
          />
          <section aria-labelledby="layout-h" className="flex flex-col gap-3">
            <div>
              <h2 id="layout-h" className="text-lg font-extrabold text-ink">
                Your page
              </h2>
              <p className="text-sm text-muted">
                Drag to change the order. Switch optional sections on when they’re ready.
              </p>
            </div>
            <LayoutList
              memberId={memberId}
              base={base}
              rows={[
                {
                  type: 'hero',
                  title: 'Hero',
                  required: true,
                  visible: true,
                  done: data.done.hero,
                  icon: 'user',
                },
                ...layout.map((l) => ({
                  type: l.type,
                  title: l.title,
                  required: l.required,
                  visible: l.visible,
                  done: l.type in data.done ? data.done[l.type as SectionType] : undefined,
                  icon: ICONS[l.type] ?? 'grid',
                })),
              ]}
            />
          </section>
          <ListGroup title="Search engines and AI answers">
            <ListRow
              icon="globe"
              label="Search and sharing"
              description="Summary, search title and description"
              href={`${base}/seo` as Route}
            />
          </ListGroup>
        </div>
      </AppPage>
    </>
  );
}

export async function SectionScreen({
  actor,
  memberId,
  type,
  base,
  banner,
}: {
  actor: Actor;
  memberId: number;
  type: string;
  base: string;
  banner?: string;
}) {
  const db = getDb();
  const optional = LAYOUT.find((s) => s.type === type && !s.required);
  if (optional) {
    const opt = await loadOptional(db, actor, memberId);
    if (!opt.layout.some((l) => l.type === type)) notFound(); // switched off for the chapter
    return (
      <EditorScreen title={optional.title} back={base as Route} banner={banner}>
        <OptionalBody memberId={memberId} type={type} opt={opt} />
      </EditorScreen>
    );
  }
  if (type === 'seo') {
    const data = await loadEditor(db, actor, memberId);
    const d = data.draft;
    const [titlePattern, descriptionPattern, chapter] = await Promise.all([
      getSetting(db, actor.chapterId, 'seo', 'titlePattern'),
      getSetting(db, actor.chapterId, 'seo', 'descriptionPattern'),
      chapterName(db, actor.chapterId),
    ]);
    const auto = memberSeo(
      {
        ...data.identity,
        designation: d.designation,
        tagline: d.tagline,
        aboutBusiness: d.aboutBusiness,
        foundedYear: d.foundedYear,
        yearsExperience: d.yearsExperience,
        serviceAreas: d.serviceAreas ?? [],
        memberSince: data.identity.registeredOn ? Number(data.identity.registeredOn.slice(0, 4)) : null,
        meet: {},
        chapter: { name: chapter },
      },
      { summary: null, seoTitle: null, seoDescription: null },
      { title: titlePattern, description: descriptionPattern },
    );
    return (
      <EditorScreen title="Search and sharing" back={base as Route} banner={banner}>
        <SeoEditor
          memberId={memberId}
          initial={{
            summary: d.summary ?? '',
            seoTitle: d.seoTitle ?? '',
            seoDescription: d.seoDescription ?? '',
          }}
          auto={auto}
          url={pageLink({ memberId, slug: data.identity.slug })}
        />
      </EditorScreen>
    );
  }
  const section = CORE_SECTIONS.find((s) => s.type === type);
  if (!section) notFound();
  const data = await loadEditor(db, actor, memberId);
  return (
    <EditorScreen title={section.title} back={base as Route} banner={banner}>
      <SectionBody
        data={data}
        type={section.type}
        roles={(await memberBadges(db, { id: memberId, userId: data.identity.userId })).map((b) => b.label)}
        accents={(await getSetting(db, actor.chapterId, 'branding', 'accents')) as readonly string[]}
      />
    </EditorScreen>
  );
}

function SectionBody({
  data,
  type,
  roles,
  accents,
}: {
  data: Data;
  type: SectionType;
  roles: string[];
  accents: readonly string[];
}) {
  const d = data.draft;
  const id = data.memberId;
  switch (type) {
    case 'hero':
      return (
        <HeroEditor
          memberId={id}
          identity={data.identity}
          hero={data.hero}
          initial={{ designation: d.designation ?? '', tagline: d.tagline ?? '', themeAccent: d.themeAccent }}
          accents={accents}
        />
      );
    case 'quick_actions':
      return (
        <QuickActionsEditor
          memberId={id}
          initial={{
            phones: (d.contact?.phones ?? []).map((p) => ({
              number: p.number,
              label: p.label ?? '',
              public: p.public,
              whatsapp: !!p.whatsapp,
            })),
            email: d.contact?.email ?? '',
            emailPublic: !!d.contact?.emailPublic,
            bookingUrl: d.contact?.bookingUrl ?? '',
          }}
        />
      );
    case 'about_business':
      return (
        <AboutBusinessEditor
          memberId={id}
          initial={{
            aboutBusiness: d.aboutBusiness ?? '',
            foundedYear: d.foundedYear ? String(d.foundedYear) : '',
            teamSize: d.teamSize ?? '',
            serviceAreas: (d.serviceAreas ?? []).join(', '),
            languages: (d.languages ?? []).join(', '),
          }}
        />
      );
    case 'about_member':
      return (
        <AboutMemberEditor
          memberId={id}
          memberSince={data.identity.registeredOn}
          roles={roles}
          initial={{
            aboutMember: d.aboutMember ?? '',
            yearsExperience: d.yearsExperience === null ? '' : String(d.yearsExperience),
            qualifications: d.qualifications ?? '',
          }}
        />
      );
    case 'services':
      return <ServicesEditor memberId={id} items={data.services} />;
    case 'contact':
      return (
        <ContactEditor
          memberId={id}
          initial={{
            address: {
              line1: d.address?.line1 ?? '',
              line2: d.address?.line2 ?? '',
              area: d.address?.area ?? '',
              city: d.address?.city ?? data.identity.city ?? '',
              state: d.address?.state ?? '',
              pincode: d.address?.pincode ?? '',
              mapUrl: d.address?.mapUrl ?? '',
            },
            hours: (d.hours ?? []).map((h) => ({ ...h, closed: !!h.closed })),
          }}
        />
      );
  }
}

function OptionalBody({ memberId, type, opt }: { memberId: number; type: string; opt: Opt }) {
  const c = (opt.content[type] ?? {}) as Record<string, unknown>;
  const items = (c.items ?? []) as never[];
  switch (type) {
    case 'gallery':
      return <GalleryEditor memberId={memberId} initial={items} files={opt.files} limit={opt.galleryLimit} />;
    case 'who_i_want_to_meet':
      return <MeetEditor memberId={memberId} initial={c} />;
    case 'testimonials':
      return <TestimonialsEditor memberId={memberId} items={opt.testimonials} />;
    case 'certificates':
      return <CertificatesEditor memberId={memberId} initial={items} files={opt.files} />;
    case 'downloads':
      return <DownloadsEditor memberId={memberId} initial={items} files={opt.files} />;
    case 'faq':
      return <FaqEditor memberId={memberId} initial={opt.faq} />;
    case 'social':
      return (
        <SocialEditor
          memberId={memberId}
          initial={opt.social}
          platforms={Object.entries(SOCIAL_PLATFORMS).map(([key, p]) => ({ key, label: p.label }))}
        />
      );
    case 'payments':
      return <PaymentsEditor memberId={memberId} initial={c} />;
    default:
      return null;
  }
}

export async function PreviewScreen({
  actor,
  memberId,
  base,
  banner,
}: {
  actor: Actor;
  memberId: number;
  base: string;
  banner?: string;
}) {
  await publishState(getDb(), actor, memberId); // permission + page exists
  return (
    <>
      <AppBar title="Preview" back={base as Route} />
      {banner && <EditingBanner text={banner} />}
      <main className="mx-auto w-full max-w-[1100px] flex-1 px-4 pt-4 pb-10 lg:px-8 lg:pt-8">
        <p className="mb-4 text-center text-sm text-muted">
          Your draft, exactly as visitors will see it once published.
        </p>
        <PreviewFrame src={`/preview/${memberId}`} />
      </main>
    </>
  );
}

export async function VersionsScreen({
  actor,
  memberId,
  base,
  banner,
}: {
  actor: Actor;
  memberId: number;
  base: string;
  banner?: string;
}) {
  const versions = await listVersions(getDb(), actor, memberId);
  return (
    <>
      <AppBar title="Version history" back={base as Route} />
      {banner && <EditingBanner text={banner} />}
      <AppPage
        title="Version history"
        subtitle="The last 10 times the page was published. Restoring puts that version in your draft."
      >
        <Card className="max-w-3xl">
          {versions.length === 0 ? (
            <EmptyState
              icon="clock"
              title="Nothing published yet"
              description="Each time you publish, a copy is kept here."
            />
          ) : (
            <ol className="divide-y divide-line" aria-label="Published versions">
              {versions.map((v, i) => (
                <li key={v.id} className="flex items-center justify-between gap-3 py-3">
                  <span className="min-w-0">
                    <span className="block font-semibold text-ink">
                      {formatDateTime(v.publishedAt)}
                      {i === 0 && (
                        <span className="ml-2 rounded-full bg-success-soft px-2 py-0.5 text-xs font-bold text-success">
                          Live
                        </span>
                      )}
                    </span>
                    {v.by && <span className="block text-[13px] text-muted">by {v.by}</span>}
                  </span>
                  <RestoreButton memberId={memberId} versionId={v.id} label={formatDateTime(v.publishedAt)} />
                </li>
              ))}
            </ol>
          )}
        </Card>
      </AppPage>
    </>
  );
}
