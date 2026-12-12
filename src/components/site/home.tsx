import type { Route } from 'next';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { preload } from 'react-dom';
import { HERO_QUALITY, HERO_SIZES, IMG_WIDTHS, optimized } from '@/lib/img';
import { Icon, type IconName } from '@/components/ui/icon';
import type { RosterMember } from '@/server/services/chapter-home';
import { VALUE_ICONS } from './content';
import {
  Acro,
  CountUp,
  Cycle,
  HeroSlider,
  MembersExplorer,
  type Message,
  MessageTabs,
  type Slide,
  type Step,
} from './home-islands';
import { EventCard, type EventItem } from './event-card';
import { Hi, Ph, PhUrl, catIcon, d } from './parts';
import { VisitForm } from './visit-form';

/**
 * Chapter home page sections (FR-CHAP-001), html/index.html markup with the template's class names, filled
 * from the editable blocks (/lt/chapter) and live member data. Interactive parts: home-islands.tsx.
 */

type Block = Record<string, unknown>;
export const list = <T,>(b: Block, k: string) => ((b[k] as T[] | undefined) ?? []).filter(Boolean);
export const str = (b: Block, k: string) => String(b[k] ?? '');

const FEATURE_ICONS: IconName[] = ['calendar', 'refresh', 'globe'];
const STAT_ICONS: IconName[] = ['globe', 'users', 'building', 'award'];
const STEP_ICONS: IconName[] = ['calendar', 'refresh', 'link', 'globe', 'trend'];

export function SectionHead({
  label,
  title,
  lead,
  center,
  row,
  children,
}: {
  label: string;
  title: ReactNode;
  lead?: string;
  center?: boolean;
  row?: boolean;
  children?: ReactNode;
}) {
  const inner = (
    <>
      <p className="label">{label}</p>
      <h2 className="h2">{typeof title === 'string' ? <Hi text={title} grad /> : title}</h2>
      {lead && <p className="lead">{lead}</p>}
    </>
  );
  if (row)
    return (
      <div className="section-head section-head--row">
        <div className="reveal">{inner}</div>
        {children}
      </div>
    );
  return <div className={`section-head reveal${center ? ' section-head--center' : ''}`}>{inner}</div>;
}

export function Hero({ block, features }: { block: Block; features: Block }) {
  const slides = list<Slide>(block, 'slides');
  // LCP (6D): the first slide's photo is requested from the <head>, before any script.
  const first = optimized(slides[0]?.image, IMG_WIDTHS.hero, HERO_QUALITY);
  if (first.src)
    preload(first.src, {
      as: 'image',
      fetchPriority: 'high',
      imageSrcSet: first.srcSet,
      imageSizes: HERO_SIZES,
    });
  return (
    <section className="hero" id="home">
      <HeroSlider slides={slides} />
      <div className="container">
        <div className="features">
          {list<{ title: string; text: string }>(features, 'items').map((f, i) => (
            <div key={i} className="feature">
              <span className="tile">
                <Icon name={FEATURE_ICONS[i] ?? 'star'} />
              </span>
              <div>
                <h2>{f.title}</h2>
                <p>{f.text}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function Values({ values }: { values: { label: string }[] }) {
  return (
    <div className="vgrid">
      {values.map((v, i) => (
        <div key={i} className="vcard reveal" style={d(i * 0.08)}>
          <span>
            <Icon name={VALUE_ICONS[i] ?? 'star'} />
          </span>
          {v.label}
        </div>
      ))}
    </div>
  );
}

export function About({
  block,
  memberCount,
  categoryCount,
}: {
  block: Block;
  memberCount: number;
  categoryCount: number;
}) {
  const rows: [IconName, string, ReactNode][] = [
    ['pin', 'Chapter', str(block, 'chapter') || 'LVB Pluto, Vadodara'],
    ['globe', 'Part of', str(block, 'partOf')],
    ['calendar', 'Meetings', str(block, 'meetings')],
    [
      'users',
      'Members',
      <>
        {memberCount} across {categoryCount} {categoryCount === 1 ? 'industry' : 'industries'}
      </>,
    ],
    ['award', 'Running since', str(block, 'since')],
  ];
  return (
    <section className="section about" id="about">
      <div className="container">
        <SectionHead label="About LVB" title={str(block, 'heading')} lead={str(block, 'lead')} />
        <div className="about__grid">
          <div>
            <Acro letters={list(block, 'letters')} />
            <p className="sublabel reveal">Our values</p>
            <Values values={list(block, 'values')} />
          </div>
          <aside className="glance reveal" style={d(0.1)}>
            <div className="glance__head">
              <span className="tile tile--glass">
                <Icon name="building" />
              </span>
              <div>
                <h3>LVB Pluto at a glance</h3>
                <span>Chapter profile</span>
              </div>
            </div>
            <div className="glance__list" role="list">
              {rows
                .filter(([, , v]) => v)
                .map(([icon, k, v]) => (
                  <div key={k} className="glance__row" role="listitem">
                    <span className="tile tile--sm" aria-hidden="true">
                      <Icon name={icon} />
                    </span>
                    <div>
                      <span className="kv__k">{k}</span>
                      <span className="kv__v">{v}</span>
                    </div>
                  </div>
                ))}
            </div>
            <div className="glance__mission">
              <p className="label">Our mission</p>
              <p>{str(block, 'mission')}</p>
            </div>
            {str(block, 'learnMore') && (
              <a className="glance__link" href={str(block, 'learnMore')} target="_blank" rel="noopener">
                Learn more about LVB India <Icon name="arrow" />
              </a>
            )}
          </aside>
        </div>
      </div>
    </section>
  );
}

export function Stats({ block }: { block: Block }) {
  return (
    <section className="statsband" aria-label="LVB in numbers">
      <div className="container">
        <div className="stats">
          {list<{ value: string; label: string }>(block, 'items').map((s, i) => (
            <div key={i} className="stat reveal" style={d(i * 0.1)}>
              <span className="tile">
                <Icon name={STAT_ICONS[i] ?? 'star'} />
              </span>
              <div>
                <CountUp value={s.value} />
                <span className="stat__l">{s.label}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function How({ block }: { block: Block }) {
  const steps = list<Omit<Step, 'icon'>>(block, 'steps').map((s, i) => ({
    ...s,
    icon: STEP_ICONS[i] ?? 'check',
  }));
  return (
    <section className="section how" id="how">
      <div className="container">
        <SectionHead label="What we do" title={str(block, 'heading')} lead={str(block, 'lead')} />
        <Cycle steps={steps} />
      </div>
    </section>
  );
}

export function Members({ roster }: { roster: RosterMember[] }) {
  const cats = new Set(roster.map((m) => m.category).filter(Boolean));
  return (
    <>
      <section className="section members" id="members">
        <div className="container">
          <SectionHead
            row
            label="Members"
            title="Meet the people behind *Pluto*"
            lead="Each member represents a business category in the chapter. Find the right person, see what they do and ask for an introduction."
          >
            <div className="members__total reveal">
              <span className="members__total-n">{roster.length}</span>
              <span>
                Members across
                <br />
                <b>{cats.size}</b> industries
              </span>
            </div>
          </SectionHead>
          <MembersExplorer roster={roster} />
          <div className="more-row">
            <Link href="/chapter-members" className="btn btn--secondary">
              Open the full member directory{' '}
              <span className="btn__ic">
                <Icon name="arrow" />
              </span>
            </Link>
          </div>
        </div>
      </section>
      {roster.length > 0 && (
        <div className="marquee" aria-hidden="true">
          <div className="marquee__track">
            {[...roster, ...roster].map((m, i) => (
              <span key={i} className="marquee__item">
                <Icon name={catIcon(m.category)} />
                {m.category ?? m.businessName}
              </span>
            ))}
          </div>
        </div>
      )}
    </>
  );
}

export type Leader = { role: string; name: string; member: RosterMember | null };
export type Director = { name: string; role: string; photo?: string };

/** Person card of the org chart (.pcard): a member opens the quick view; a director has no page. */
function PCard({
  p,
  gold,
}: {
  p: { name: string; role: string; biz?: string; member?: RosterMember | null; photo?: string };
  gold: boolean;
}) {
  const inner = (
    <>
      <span className="pcard__avatar">
        {p.member ? <Ph p={p.member} /> : <PhUrl name={p.name} url={p.photo} />}
      </span>
      <span className={`badge pcard__role${gold ? '' : ' badge--blue'}`}>
        <Icon name={gold ? 'star' : 'award'} />
        {p.role}
      </span>
      <span className="pcard__name">{p.name}</span>
      {p.biz && <span className="pcard__biz">{p.biz}</span>}
      {p.member && (
        <span className="mcard__cta">
          View profile <Icon name="arrow" />
        </span>
      )}
    </>
  );
  return p.member ? (
    <Link className="pcard" href={p.member.href as Route} data-open={p.member.id} data-list="leaders">
      {inner}
    </Link>
  ) : (
    <div className="pcard">{inner}</div>
  );
}

/** Directors → leadership team org chart (home + /leadership). */
export function Org({ directors, leadership }: { directors: Director[]; leadership: Leader[] }) {
  return (
    <div className="org">
      {directors.length > 0 && (
        <div className="org__tier reveal">
          <p className="org__label">
            <span>
              <span>
                <Icon name="award" />
              </span>
              Directors · LVB Vadodara
            </span>
          </p>
          <div className="org__row" tabIndex={0}>
            {directors.map((p) => (
              <PCard
                key={p.name}
                p={{
                  name: p.name,
                  role: p.role.split(',')[0] ?? p.role,
                  biz: p.role.split(',').slice(1).join(',').trim() || undefined,
                  photo: p.photo,
                }}
                gold={false}
              />
            ))}
          </div>
        </div>
      )}
      {directors.length > 0 && leadership.length > 0 && <div className="org__link" aria-hidden="true" />}
      {leadership.length > 0 && (
        <div className="org__tier reveal">
          <p className="org__label">
            <span>
              <span>
                <Icon name="users" />
              </span>
              Leadership team · LVB Pluto
            </span>
          </p>
          <div className="org__row" tabIndex={0}>
            {leadership.map((l) => (
              <PCard
                key={l.role}
                p={{ name: l.name, role: l.role, biz: l.member?.businessName, member: l.member }}
                gold
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/** FR-TEAM-006: chapter teams (co-ordinators), in the template's benefit-card idiom. */
export function Teams({
  teams,
}: {
  teams: { name: string; people: { member: RosterMember; title: string; lead: boolean }[] }[];
}) {
  if (!teams.length) return null;
  return (
    <div className="teams">
      <p className="org__label reveal">
        <span>
          <span>
            <Icon name="handshake" />
          </span>
          Chapter teams
        </span>
      </p>
      <div className="bgrid" style={{ marginTop: 22 }}>
        {teams.map((t, i) => (
          <article key={t.name} className="bcard reveal" style={d((i % 3) * 0.08)}>
            <div>
              <h3>{t.name}</h3>
            </div>
            <ul>
              {t.people.map((p) => (
                <li key={p.member.id}>
                  <Link href={p.member.href as Route} data-open={p.member.id} data-list="teams">
                    <span>{p.member.name}</span>
                    {p.lead && <span className="badge">Lead</span>}
                  </Link>
                </li>
              ))}
            </ul>
          </article>
        ))}
      </div>
    </div>
  );
}

export function Leadership({ directors, leadership }: { directors: Director[]; leadership: Leader[] }) {
  return (
    <section className="section leaders" id="leadership">
      <div className="container">
        <SectionHead
          center
          label="Leadership"
          title="The team that leads the chapter"
          lead="Directors of LVB Vadodara guide the chapter, and the LVB Pluto leadership team runs it together with the members."
        />
        <Org directors={directors} leadership={leadership} />
        {/* Chapter teams: on /leadership only (owner, 2026-12-10). */}
        <div className="more-row">
          <Link href="/leadership-team" className="btn btn--secondary">
            Meet the leadership team{' '}
            <span className="btn__ic">
              <Icon name="arrow" />
            </span>
          </Link>
        </div>
      </div>
    </section>
  );
}

/** Messages + the directors who sign them (matched on the role: "Executive Directors, …" → Executive Director). */
export function messagesWithPeople(block: Block, directors: Director[]): Message[] {
  return list<Omit<Message, 'people'>>(block, 'items').map((m) => ({
    ...m,
    // ponytail: role-prefix match; give messages an explicit "signed by" field if names ever clash.
    people: directors.filter((p) =>
      m.signRole.toLowerCase().startsWith((p.role.split(',')[0] ?? '').toLowerCase()),
    ),
  }));
}

export function Messages({ items, id = 'messages' }: { items: Message[]; id?: string }) {
  if (!items.length) return null;
  return (
    <section className="section messages" id={id}>
      <div className="container">
        <MessageTabs items={items} />
      </div>
    </section>
  );
}

export function Events({ block }: { block: Block }) {
  const items = list<EventItem>(block, 'items');
  if (!items.length) return null;
  return (
    <section className="section events" id="events">
      <div className="container">
        <SectionHead row label="Events" title="Recent chapter events">
          <Link className="link reveal" href="/events">
            View all events <Icon name="arrow" />
          </Link>
        </SectionHead>
        <div className="egrid" tabIndex={0}>
          {items.slice(0, 3).map((e, i) => (
            <EventCard key={i} e={e} i={i} />
          ))}
        </div>
      </div>
    </section>
  );
}

export function Testimonials({ block }: { block: Block }) {
  const items = list<{ quote: string; name: string; business?: string }>(block, 'items');
  if (!items.length) return null;
  return (
    <section className="section section--tint" id="testimonials">
      <div className="container">
        <SectionHead label="Testimonials" title="What members say" />
        <div className="mp-testis">
          {items.map((t, i) => (
            <figure key={i} className="mp-testi reveal" style={d((i % 2) * 0.08)}>
              <span className="mp-testi__q">
                <Icon name="quote" />
              </span>
              <blockquote>{t.quote}</blockquote>
              <figcaption>
                <span>
                  <PhUrl name={t.name} />
                  <span>
                    <b>{t.name}</b>
                    {t.business && <small>{t.business}</small>}
                  </span>
                </span>
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}

const VISIT_STEPS: [IconName, string, string][] = [
  ['edit', 'Share your details', 'Takes less than a minute'],
  ['phone', 'We call to confirm', 'Date and venue of the next meeting'],
  ['users', 'Attend and connect', 'Introduce your business to the room'],
];

/** Home page "Visit us" card (template #visit). */
export function Visit({ block }: { block: Block }) {
  return (
    <section className="section visit" id="visit">
      <div className="container">
        <div className="visit__card reveal">
          <div className="visit__info">
            <p className="label label--light">Visit us</p>
            <h2 className="h2 h2--light">{str(block, 'heading')}</h2>
            <p className="lead lead--light">{str(block, 'lead')}</p>
            <ul className="visit__list">
              {VISIT_STEPS.map(([icon, b, s]) => (
                <li key={b}>
                  <span className="tile tile--glass">
                    <Icon name={icon} />
                  </span>
                  <div>
                    <b>{b}</b>
                    <span>{s}</span>
                  </div>
                </li>
              ))}
            </ul>
          </div>
          <div className="visit__form" id="visit-form">
            <VisitForm kind="visit" />
          </div>
        </div>
      </div>
    </section>
  );
}
