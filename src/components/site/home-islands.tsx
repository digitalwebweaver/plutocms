'use client';

import type { Route } from 'next';
import Link from 'next/link';
import { type CSSProperties, useEffect, useRef, useState } from 'react';
import { Icon, type IconName } from '@/components/ui/icon';
import { HERO_QUALITY, HERO_SIZES, IMG_WIDTHS, optimized } from '@/lib/img';
import type { RosterMember } from '@/server/services/chapter-home';
import { MemberCardLink } from './member-card-link';
import { Hi, Ph, PhUrl, catIcon, firstName } from './parts';

/** Interactive parts of the home page, ported from the template's html/js/home.js. */

const pad = (n: number) => String(n).padStart(2, '0');
const isDesktop = () => window.matchMedia('(min-width: 900px)').matches;

/* ---------- Hero slider ---------- */
export type Slide = { kicker: string; title: string; text: string; image?: string };
const SLIDE_MS = 6500;

export function HeroSlider({ slides }: { slides: Slide[] }) {
  const [cur, setCur] = useState(0);
  const [paused, setPaused] = useState(false);
  const [tick, setTick] = useState(0); // restarts the bar + copy animation on every change
  const x0 = useRef<number | null>(null);
  const n = slides.length || 1;
  // Slides are stacked in one place, so "lazy" alone doesn't help: the browser sees them all on screen.
  // Only the first photo is in the page at first; the next joins after the page has loaded, then one ahead.
  const [upTo, setUpTo] = useState(0);
  useEffect(() => {
    const warm = () => setUpTo((u) => Math.max(u, 1));
    if (document.readyState === 'complete') warm();
    else window.addEventListener('load', warm, { once: true });
    return () => window.removeEventListener('load', warm);
  }, []);
  const show = (i: number) => {
    const next = ((i % n) + n) % n;
    setCur(next);
    setUpTo((u) => Math.max(u, next + 1));
    setTick((t) => t + 1);
  };
  useEffect(() => {
    if (paused || n < 2) return;
    const t = setTimeout(() => show(cur + 1), SLIDE_MS);
    const onVis = () => document.hidden && clearTimeout(t);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      clearTimeout(t);
      document.removeEventListener('visibilitychange', onVis);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- re-arm on every slide change
  }, [cur, paused, tick, n]);
  const s = slides[cur];
  return (
    <div
      className={`slider${paused ? ' is-paused' : ''}`}
      aria-roledescription="carousel"
      aria-label="Highlights"
      style={{ '--slide-dur': `${SLIDE_MS}ms` } as CSSProperties}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onTouchStart={(e) => (x0.current = e.touches[0]?.clientX ?? null)}
      onTouchEnd={(e) => {
        if (x0.current === null) return;
        const dx = (e.changedTouches[0]?.clientX ?? x0.current) - x0.current;
        x0.current = null;
        if (Math.abs(dx) > 50) show(cur + (dx < 0 ? 1 : -1));
      }}
    >
      <div className="slider__slides">
        {slides.map((sl, i) => (
          <div key={i} className={`slide${i === cur ? ' is-active' : ''}`}>
            {sl.image && (i <= upTo || i === cur) && (
              // eslint-disable-next-line @next/next/no-img-element -- chapter photos from the content blocks
              <img
                {...optimized(sl.image, IMG_WIDTHS.hero, HERO_QUALITY)}
                sizes={HERO_SIZES}
                alt=""
                loading={i ? 'lazy' : 'eager'}
                fetchPriority={i ? 'auto' : 'high'}
              />
            )}
          </div>
        ))}
      </div>
      <div className="slider__shade" />
      <div className="container slider__content">
        {s && (
          <div className="slider__copy is-in" key={tick}>
            <span className="slider__kicker">
              <Icon name="pin" />
              {s.kicker}
            </span>
            <h1 className="slider__title">
              <Hi text={s.title} />
            </h1>
            <p className="slider__text">{s.text}</p>
          </div>
        )}
        <div className="hero__ctas">
          <Link href="/chapter-members" className="btn btn--light">
            Meet the members{' '}
            <span className="btn__ic">
              <Icon name="arrow" />
            </span>
          </Link>
          <Link href={'/contact-us#visit-form' as Route} className="btn btn--glass">
            Plan a visit
          </Link>
        </div>
      </div>
      <div className="container slider__controls">
        <div className="slider__bars">
          {slides.map((sl, i) => (
            <button
              key={i === cur ? `a${tick}` : i}
              className={`sbar${i === cur ? ' is-active' : ''}${i < cur ? ' is-done' : ''}`}
              type="button"
              aria-label={`Slide ${i + 1}`}
              onClick={() => show(i)}
            >
              <span>{sl.kicker}</span>
              <i />
            </button>
          ))}
        </div>
        <div className="slider__nav">
          <span className="slider__count">
            <b>{pad(cur + 1)}</b> / <span>{pad(n)}</span>
          </span>
          <button
            className="round-btn"
            type="button"
            aria-label="Previous slide"
            onClick={() => show(cur - 1)}
          >
            <Icon name="chevL" />
          </button>
          <button className="round-btn" type="button" aria-label="Next slide" onClick={() => show(cur + 1)}>
            <Icon name="chevR" />
          </button>
        </div>
      </div>
    </div>
  );
}

/* ---------- About: acronym accordion ---------- */
export function Acro({ letters }: { letters: { letter: string; word: string; text: string }[] }) {
  const [open, setOpen] = useState(0);
  return (
    <div className="acro reveal">
      {letters.map((l, i) => (
        <button
          key={i}
          className={`acro__row${i === open ? ' is-open' : ''}`}
          type="button"
          aria-expanded={i === open}
          onClick={() => setOpen(i)}
          onMouseEnter={() => isDesktop() && setOpen(i)}
        >
          <span className="acro__letter">{l.letter}</span>
          <span className="acro__body">
            <span className="acro__word">{l.word}</span>
            <span className="acro__text">
              <span>{l.text}</span>
            </span>
          </span>
          <span className="acro__toggle">
            <Icon name="plus" />
          </span>
        </button>
      ))}
    </div>
  );
}

/* ---------- How: step explorer ---------- */
export type Step = { title: string; short: string; desc: string; points: string; icon: IconName };
const CYCLE_MS = 7000;

export function Cycle({ steps }: { steps: Step[] }) {
  const root = useRef<HTMLDivElement>(null);
  const tabs = useRef<HTMLDivElement>(null);
  const [cur, setCur] = useState(0);
  const [tick, setTick] = useState(0);
  const [paused, setPaused] = useState(false);
  const [inView, setInView] = useState(false);
  const n = steps.length || 1;
  const show = (i: number, user?: boolean) => {
    const k = ((i % n) + n) % n;
    setCur(k);
    setTick((t) => t + 1);
    const at = tabs.current?.children[k] as HTMLElement | undefined;
    if (user && at && !isDesktop()) tabs.current?.scrollTo({ left: at.offsetLeft - 16, behavior: 'smooth' });
  };
  useEffect(() => {
    const io = new IntersectionObserver((en) => setInView(!!en[0]?.isIntersecting), { threshold: 0.35 });
    if (root.current) io.observe(root.current);
    return () => io.disconnect();
  }, []);
  useEffect(() => {
    if (!inView || paused) return;
    const t = setTimeout(() => show(cur + 1), CYCLE_MS);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- re-arm on every step change
  }, [cur, tick, inView, paused]);
  const s = steps[cur];
  const points = (s?.points ?? '')
    .split('\n')
    .map((p) => p.trim())
    .filter(Boolean);
  return (
    <div
      ref={root}
      className={`cycle reveal${paused ? ' is-paused' : ''}`}
      style={{ '--cycle-dur': `${CYCLE_MS}ms` } as CSSProperties}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div className="cycle__tabs" ref={tabs} role="tablist" aria-label="Steps">
        {steps.map((st, i) => (
          <button
            key={i === cur ? `a${tick}` : i}
            className={`ctab${i === cur ? ' is-active' : ''}`}
            type="button"
            role="tab"
            aria-selected={i === cur}
            onClick={() => show(i, true)}
          >
            <span className="ctab__n">
              <Icon name={st.icon} />
            </span>
            <span>
              <span className="ctab__t">{st.title}</span>
              <span className="ctab__s">{st.short}</span>
            </span>
            <span className="ctab__arrow">
              <Icon name="chevR" />
            </span>
            <span className="ctab__bar" />
          </button>
        ))}
      </div>
      <div className="cycle__panel" role="tabpanel" data-n={pad(cur + 1)}>
        {s && (
          <div className="cpanel" key={tick}>
            <div className="cpanel__top">
              <span className="tile">
                <Icon name={s.icon} />
              </span>
              <span className="cpanel__step">
                Step {cur + 1} of {n}
              </span>
            </div>
            <h3>{s.title}</h3>
            <p>{s.desc}</p>
            <ul>
              {points.map((p) => (
                <li key={p}>
                  <span>
                    <Icon name="check" />
                  </span>
                  {p}
                </li>
              ))}
            </ul>
            <div className="cpanel__nav">
              <div className="cpanel__dots">
                {steps.map((_, j) => (
                  <span key={j} className={j === cur ? 'is-on' : undefined} />
                ))}
              </div>
              <div className="cpanel__btns">
                <button
                  className="icon-btn"
                  type="button"
                  aria-label="Previous step"
                  onClick={() => show(cur - 1, true)}
                >
                  <Icon name="chevL" />
                </button>
                <button
                  className="icon-btn"
                  type="button"
                  aria-label="Next step"
                  onClick={() => show(cur + 1, true)}
                >
                  <Icon name="chevR" />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/* ---------- Members: stories, search, category chips, grid / list ---------- */
export function MembersExplorer({ roster }: { roster: RosterMember[] }) {
  const [cat, setCat] = useState('All');
  const [q, setQ] = useState('');
  const [view, setView] = useState<'grid' | 'list'>('grid');
  const cats = ['All', ...new Set(roster.map((m) => m.category).filter((c): c is string => !!c))];
  const term = q.trim().toLowerCase();
  const list = roster.filter(
    (m) =>
      (cat === 'All' || m.category === cat) &&
      (!term || `${m.name} ${m.businessName} ${m.category ?? ''}`.toLowerCase().includes(term)),
  );
  return (
    <>
      <div className="stories" aria-label="Quick view">
        {roster.map((m) => (
          <a key={m.id} className="story" href={m.href} data-open={m.id} data-list="stories">
            <span className="story__ring">
              <Ph p={m} sizes="60px" />
            </span>
            <span>{firstName(m.name)}</span>
          </a>
        ))}
      </div>
      <div className="toolbar" id="toolbar">
        <label className="search-field">
          <span>
            <Icon name="search" />
          </span>
          <span className="sr-only">Search members</span>
          <input
            type="search"
            placeholder="Search name, business or category"
            autoComplete="off"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </label>
        <div className="seg" role="group" aria-label="View">
          {(['grid', 'list'] as const).map((v) => (
            <button
              key={v}
              className={`seg__btn${view === v ? ' is-active' : ''}`}
              type="button"
              aria-pressed={view === v}
              onClick={() => setView(v)}
            >
              <Icon name={v} />
              {v === 'grid' ? 'Grid' : 'List'}
            </button>
          ))}
        </div>
        <div className="chips">
          {cats.map((c) => (
            <button
              key={c}
              type="button"
              className={`chipf${cat === c ? ' is-active' : ''}`}
              onClick={() => setCat(c)}
            >
              <span>
                <Icon name={c === 'All' ? 'grid' : catIcon(c)} />
              </span>
              {c} <small>{c === 'All' ? roster.length : roster.filter((m) => m.category === c).length}</small>
            </button>
          ))}
        </div>
      </div>
      <p className="count">
        Showing {list.length} of {roster.length} members
      </p>
      <div className={`mgrid${view === 'list' ? ' is-list' : ''}`}>
        {list.map((m, i) =>
          view === 'list' ? (
            <Link
              key={m.id}
              className="mrow"
              href={m.href as Route}
              data-open={m.id}
              data-list="members"
              style={{ animationDelay: `${Math.min(i * 50, 400)}ms` }}
            >
              <Ph p={m} sizes="56px" />
              <span className="mrow__name">
                {m.name}
                <small>{m.businessName}</small>
              </span>
              <span className="mrow__cat">
                <Icon name={catIcon(m.category)} />
                {m.category}
              </span>
              <span className="mrow__go">
                <Icon name="arrow" />
              </span>
            </Link>
          ) : (
            <MemberCardLink key={m.id} m={m} i={i} />
          ),
        )}
      </div>
      {list.length === 0 && (
        <div className="empty">
          <span className="tile">
            <Icon name="search" />
          </span>
          <p>{roster.length ? 'No member matches that search.' : 'Member pages are being set up.'}</p>
          {roster.length > 0 && (
            <button
              className="btn btn--secondary btn--sm"
              type="button"
              onClick={() => {
                setCat('All');
                setQ('');
              }}
            >
              Clear filters
            </button>
          )}
        </div>
      )}
    </>
  );
}

/* ---------- Directors' messages (tabs) ---------- */
export type Message = {
  tab: string;
  title: string;
  body: string;
  sign: string;
  signRole: string;
  people: { name: string; role: string; photo?: string }[];
};

export function MessageTabs({ items }: { items: Message[] }) {
  const [cur, setCur] = useState(0);
  const m = items[cur];
  return (
    <>
      <div className="section-head section-head--row reveal">
        <div>
          <p className="label">From the directors</p>
          <h2 className="h2">A message to members and visitors</h2>
        </div>
        <div className="msg__tabs" role="tablist" aria-label="Messages">
          {items.map((it, i) => (
            <button
              key={i}
              className={`mtab${i === cur ? ' is-active' : ''}`}
              type="button"
              role="tab"
              aria-selected={i === cur}
              onClick={() => setCur(i)}
            >
              <span className="stack">
                {it.people.map((p) => (
                  <PhUrl key={p.name} name={p.name} url={p.photo} />
                ))}
              </span>
              {it.tab}
            </button>
          ))}
        </div>
      </div>
      {m && (
        <div className="msg reveal">
          <div className="msg__card" key={cur}>
            <div className="msg__people">
              <p className="label label--light">{m.title}</p>
              {m.people.map((p) => (
                <span key={p.name} className="msg__person">
                  <PhUrl name={p.name} url={p.photo} />
                  <span>
                    <b>{p.name}</b>
                    <small>{p.role}</small>
                  </span>
                </span>
              ))}
            </div>
            <div className="msg__body">
              <span className="msg__quote">
                <Icon name="quote" />
              </span>
              <h3>{m.title}</h3>
              {m.body
                .split(/\n\s*\n/)
                .filter(Boolean)
                .map((p, j) =>
                  p.startsWith('!') ? (
                    <p key={j} className="msg__hl">
                      “{p.slice(1)}”
                    </p>
                  ) : (
                    <p key={j}>{p}</p>
                  ),
                )}
              <div className="msg__sign">
                <span className="stack">
                  {m.people.map((p) => (
                    <PhUrl key={p.name} name={p.name} url={p.photo} />
                  ))}
                </span>
                <span className="msg__sign__txt">
                  <b>{m.sign}</b>
                  <small>{m.signRole}</small>
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

/* ---------- FAQ (contact page, member pages) ---------- */

/** Stats band number: the real value in the HTML; counts up from 0 once on screen (template count-up). */
export function CountUp({ value }: { value: string }) {
  const m = /^([\d,]+)(\D*)$/.exec(value.trim());
  const target = m?.[1] ? Number(m[1].replace(/,/g, '')) : null;
  const ref = useRef<HTMLSpanElement>(null);
  const [shown, setShown] = useState(value);
  useEffect(() => {
    const el = ref.current;
    if (target === null || !el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let raf = 0;
    const io = new IntersectionObserver(([e]) => {
      if (!e?.isIntersecting) return;
      io.disconnect();
      const t0 = performance.now();
      const run = (t: number) => {
        const k = Math.min(1, (t - t0) / 1600);
        setShown(Math.round(target * (1 - Math.pow(1 - k, 3))).toLocaleString('en-IN') + (m?.[2] ?? ''));
        if (k < 1) raf = requestAnimationFrame(run);
      };
      raf = requestAnimationFrame(run);
    });
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once per value
  }, [value]);
  return (
    <span className="stat__n" ref={ref}>
      {shown}
    </span>
  );
}
