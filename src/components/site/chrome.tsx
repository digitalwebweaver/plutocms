'use client';

import type { Route } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Icon, type IconName } from '@/components/ui/icon';
import type { RosterMember } from '@/server/services/chapter-home';
import { NAV, SOCIAL, VISIT_HREF } from './content';
import { ContactButtons, Ph, firstName } from './parts';

/**
 * The template's shared shell (html/js/app.js) as one client island: top bar, header, mobile tab bar and
 * "More" drawer, search palette (Ctrl+K), member quick-view sheet, toast, back-to-top, reveal + count-up.
 * Pages talk to it through DOM attributes, like the template: [data-open]=member id (+ data-list),
 * [data-intro]=member id, and the `lvb:toast` event.
 */

function activeKey(path: string) {
  if (path === '/') return 'home';
  const seg = path.split('/')[1] ?? '';
  const hit = NAV.find((n) => n.href === `/${seg}`);
  if (hit) return hit.key;
  if (seg === 'visit' || seg === 'join') return 'contact';
  if (seg === 'privacy') return '';
  return 'members'; // a member page (template: page "member" → Members)
}

export const toast = (msg: string) => window.dispatchEvent(new CustomEvent('lvb:toast', { detail: msg }));
const lock = (on: boolean) => document.documentElement.classList.toggle('is-locked', on);

export function TopBar({ meets }: { meets: string }) {
  return (
    <div className="topbar">
      <div className="container topbar__inner">
        <span className="topbar__hindi">मिलेंगे सबके हाथ, तब ही तो होंगे कामयाब</span>
        <div className="topbar__right">
          <span className="topbar__item">
            <Icon name="clock" />
            {meets}
          </span>
          <a className="topbar__item" href="https://www.lvb-india.com/" target="_blank" rel="noopener">
            <Icon name="globe" />
            Part of LVB India
          </a>
          <div className="topbar__social">
            {SOCIAL.map((s) => (
              <a key={s.label} href={s.href} target="_blank" rel="noopener" aria-label={s.label}>
                <Icon name={s.icon} />
              </a>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/** The member list for search and quick view, fetched once per page load (6D: not embedded in every page). */
let rosterRequest: Promise<RosterMember[]> | null = null;
const fetchRoster = () =>
  (rosterRequest ??= fetch('/api/roster')
    .then((r) => (r.ok ? (r.json() as Promise<RosterMember[]>) : []))
    .catch(() => {
      rosterRequest = null; // try again next time
      return [];
    }));

export function SiteChrome() {
  const [roster, setRoster] = useState<RosterMember[]>([]);
  const loadRoster = useCallback(() => fetchRoster().then((r) => (setRoster(r), r)), []);
  const path = usePathname();
  const router = useRouter();
  const active = activeKey(path);
  const [scrolled, setScrolled] = useState(false);
  const [toTop, setToTop] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [search, setSearch] = useState(false);
  const [sheet, setSheet] = useState<{ id: number; ids: number[] } | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const byId = useMemo(() => new Map(roster.map((m) => [m.id, m])), [roster]);

  // Fetch the list when the page is idle, so search and quick view open at once later.
  useEffect(() => {
    const t = setTimeout(() => void loadRoster(), 3000);
    return () => clearTimeout(t);
  }, [loadRoster]);
  useEffect(() => {
    if (search) void loadRoster();
  }, [search, loadRoster]);

  // Close overlays on navigation.
  useEffect(() => {
    setDrawer(false);
    setSearch(false);
    setSheet(null);
  }, [path]);
  useEffect(() => {
    lock(drawer || search || !!sheet);
  }, [drawer, search, sheet]);

  // Header state, back-to-top, sticky toolbar shadow.
  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      setScrolled(y > 50);
      setToTop(y > 900);
      const tb = document.getElementById('toolbar');
      const hdr = document.getElementById('hdr');
      if (tb && hdr)
        tb.classList.toggle(
          'is-stuck',
          tb.getBoundingClientRect().top <= hdr.offsetHeight + 2 &&
            (tb.parentElement?.getBoundingClientRect().top ?? 0) < 0,
        );
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Reveal on scroll, also for content islands render later.
  useEffect(() => {
    document.querySelector('.site')?.classList.remove('no-js');
    const io = new IntersectionObserver(
      (en) =>
        en.forEach((e) => {
          if (!e.isIntersecting) return;
          // An attribute, not only a class: islands that re-render their className (Cycle pausing on hover,
          // an FAQ opening, a video playing) would otherwise wipe `is-in` and the element would vanish.
          e.target.setAttribute('data-in', '');
          e.target.classList.add('is-in');
          io.unobserve(e.target);
        }),
      { threshold: 0.12, rootMargin: '0px 0px -30px 0px' },
    );
    const scan = () =>
      document.querySelectorAll('.reveal:not([data-rv])').forEach((el) => {
        el.setAttribute('data-rv', '1');
        io.observe(el);
      });
    scan();
    const mo = new MutationObserver(scan);
    mo.observe(document.body, { childList: true, subtree: true });
    return () => {
      io.disconnect();
      mo.disconnect();
    };
  }, []);

  // Toasts from anywhere.
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>;
    const on = (e: Event) => {
      setMsg((e as CustomEvent<string>).detail);
      clearTimeout(t);
      t = setTimeout(() => setMsg(null), 2600);
    };
    window.addEventListener('lvb:toast', on);
    return () => window.removeEventListener('lvb:toast', on);
  }, []);

  const requestIntro = useCallback(
    (m: RosterMember) => {
      const meet = `${m.name} (${m.businessName})`;
      setSheet(null);
      if (document.getElementById('visit-form')) {
        window.dispatchEvent(new CustomEvent('lvb:intro', { detail: meet }));
        setTimeout(() => document.getElementById('visit-form')?.scrollIntoView({ behavior: 'smooth' }), 80);
        toast(`Introduction to ${m.name} added to your request`);
      } else router.push(`/contact-us?meet=${encodeURIComponent(meet)}#visit-form` as Route);
    },
    [router],
  );

  // [data-open] → quick view; [data-intro] → request an introduction (template app.js).
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
      const t = e.target as Element;
      const open = t.closest<HTMLElement>('[data-open]');
      if (open) {
        const id = Number(open.dataset.open);
        e.preventDefault();
        const href = open.closest('a')?.getAttribute('href');
        const list = open.dataset.list;
        // The cards on screen in the same list, in page order: the quick view steps through them.
        const onScreen = [...document.querySelectorAll<HTMLElement>(`[data-open][data-list="${list}"]`)].map(
          (x) => Number(x.dataset.open),
        );
        const show = (r: RosterMember[]) => {
          const ids = new Set(r.map((m) => m.id));
          if (!ids.has(id)) {
            if (href) router.push(href as Route); // not a public member page: follow the link
            return;
          }
          const visible = onScreen.filter((x, i, a) => ids.has(x) && a.indexOf(x) === i);
          setSearch(false);
          setSheet({ id, ids: visible.includes(id) ? visible : [id] });
        };
        // Usually loaded already (idle prefetch); otherwise fetched now.
        if (byId.size) show(roster);
        else void loadRoster().then(show);
        return;
      }
      const intro = t.closest<HTMLElement>('[data-intro]');
      if (intro) {
        const id = Number(intro.dataset.intro);
        e.preventDefault();
        const go = (r: RosterMember[]) => {
          const m = r.find((x) => x.id === id);
          if (m) requestIntro(m);
        };
        if (byId.size) go(roster);
        else void loadRoster().then(go);
      }
    };
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, [byId, roster, loadRoster, router, requestIntro]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearch((s) => !s);
        return;
      }
      if (e.key === 'Escape') {
        setSearch(false);
        setSheet(null);
        setDrawer(false);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  const inMore = ['leadership', 'gallery', 'contact'].includes(active);
  const tabs = [
    { key: 'home', label: 'Home', href: '/', icon: 'home' as IconName },
    { key: 'about', label: 'About', href: '/about-us', icon: 'info' as IconName },
    { key: 'members', label: 'Members', href: '/chapter-members', icon: 'users' as IconName, main: true },
    { key: 'events', label: 'Events', href: '/events', icon: 'calendar' as IconName },
  ];

  return (
    <>
      <header className={`hdr${scrolled ? ' is-scrolled' : ''}`} id="hdr">
        <div className="container hdr__inner">
          <Link href="/" className="hdr__logo" aria-label="LVB Pluto home">
            <Image src="/brand/logo.png" alt="LVB Vadodara | Pluto" width={124} height={43} priority />
          </Link>
          <nav className="hdr__nav" aria-label="Main">
            {NAV.map((n) => (
              <Link
                key={n.key}
                href={n.href as Route}
                data-nav={n.key}
                className={n.key === active ? 'is-active' : undefined}
                aria-current={n.key === active ? 'page' : undefined}
              >
                {n.label}
              </Link>
            ))}
          </nav>
          <div className="hdr__actions">
            <button
              className="icon-btn"
              type="button"
              aria-label="Find a member"
              onClick={() => setSearch(true)}
            >
              <Icon name="search" />
            </button>
            <Link href={VISIT_HREF as Route} className="btn btn--primary btn--sm">
              Plan a visit{' '}
              <span className="btn__ic">
                <Icon name="arrow" />
              </span>
            </Link>
          </div>
        </div>
      </header>

      <nav className="tabbar" aria-label="App">
        {tabs.map((t) =>
          t.main ? (
            <Link
              key={t.key}
              href={t.href as Route}
              className={`tabbar__main${active === t.key ? ' is-active' : ''}`}
            >
              <span className="tabbar__fab">
                <Icon name={t.icon} />
              </span>
              <span>{t.label}</span>
            </Link>
          ) : (
            <Link key={t.key} href={t.href as Route} className={active === t.key ? 'is-active' : undefined}>
              <span>
                <Icon name={t.icon} />
              </span>
              <span>{t.label}</span>
            </Link>
          ),
        )}
        <a
          href="#"
          role="button"
          className={inMore ? 'is-active' : undefined}
          onClick={(e) => {
            e.preventDefault();
            setDrawer(true);
          }}
        >
          <span>
            <Icon name="grid" />
          </span>
          <span>More</span>
        </a>
      </nav>

      <div className={`drawer${drawer ? ' is-open' : ''}`} aria-hidden={!drawer}>
        <div className="drawer__scrim" onClick={() => setDrawer(false)} />
        <div className="drawer__panel" role="dialog" aria-modal="true" aria-label="Menu">
          <div className="drawer__handle">
            <span />
          </div>
          <div className="drawer__head">
            <Image src="/brand/logo.png" alt="LVB Pluto" width={86} height={30} />
            <button className="icon-btn" type="button" aria-label="Close" onClick={() => setDrawer(false)}>
              <Icon name="close" />
            </button>
          </div>
          <div className="drawer__grid">
            {NAV.map((n) => (
              <Link
                key={n.key}
                href={n.href as Route}
                className={`drawer__item${n.key === active ? ' is-active' : ''}`}
              >
                <span className="tile tile--sm">
                  <Icon name={n.icon} />
                </span>
                {n.label}
              </Link>
            ))}
          </div>
          <Link href={VISIT_HREF as Route} className="btn btn--primary btn--block">
            Plan a visit{' '}
            <span className="btn__ic">
              <Icon name="arrow" />
            </span>
          </Link>
          <div className="drawer__social social">
            {SOCIAL.map((s) => (
              <a key={s.label} href={s.href} target="_blank" rel="noopener" aria-label={s.label}>
                <Icon name={s.icon} />
              </a>
            ))}
          </div>
        </div>
      </div>

      <button
        className={`totop${toTop ? ' is-on' : ''}`}
        type="button"
        aria-label="Back to top"
        onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
      >
        <Icon name="chevU" />
      </button>

      <Sheet
        state={sheet}
        byId={byId}
        onClose={() => setSheet(null)}
        onStep={(id) => setSheet((s) => (s ? { ...s, id } : s))}
        onIntro={requestIntro}
      />
      <Search
        open={search}
        roster={roster}
        onClose={() => setSearch(false)}
        onPick={(id) => {
          setSearch(false);
          setSheet({ id, ids: roster.map((m) => m.id) });
        }}
      />
      <div className={`toast${msg ? ' is-on' : ''}`} aria-live="polite">
        {msg}
      </div>
    </>
  );
}

function Sheet({
  state,
  byId,
  onClose,
  onStep,
  onIntro,
}: {
  state: { id: number; ids: number[] } | null;
  byId: Map<number, RosterMember>;
  onClose: () => void;
  onStep: (id: number) => void;
  onIntro: (m: RosterMember) => void;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const last = useRef<{ id: number; ids: number[] } | null>(null);
  if (state) last.current = state;
  const cur = state ?? last.current;
  const m = cur ? byId.get(cur.id) : undefined;
  const i = cur && m ? cur.ids.indexOf(m.id) : 0;
  const step = (dir: number) => {
    const id = cur?.ids[(i + dir + cur.ids.length) % cur.ids.length];
    if (id !== undefined) onStep(id);
  };

  useEffect(() => {
    if (!state) return;
    panel.current?.scrollTo({ top: 0 });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') step(1);
      if (e.key === 'ArrowLeft') step(-1);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  });

  // Swipe down to close on phones (template behaviour).
  const y0 = useRef<number | null>(null);
  const dy = useRef(0);
  const pad = (n: number) => String(n).padStart(2, '0');

  return (
    <div className={`sheet${state ? ' is-open' : ''}`} aria-hidden={!state}>
      <div className="sheet__scrim" onClick={onClose} />
      <div
        ref={panel}
        className="sheet__panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="sheetName"
        onTouchStart={(e) => {
          if (window.matchMedia('(min-width: 900px)').matches || (panel.current?.scrollTop ?? 0) > 0) return;
          y0.current = e.touches[0]?.clientY ?? null;
          dy.current = 0;
          panel.current?.classList.add('is-dragging');
        }}
        onTouchMove={(e) => {
          if (y0.current === null || !panel.current) return;
          dy.current = (e.touches[0]?.clientY ?? y0.current) - y0.current;
          if (dy.current > 0) panel.current.style.transform = `translateY(${dy.current}px)`;
        }}
        onTouchEnd={() => {
          if (y0.current === null || !panel.current) return;
          panel.current.classList.remove('is-dragging');
          panel.current.style.transform = '';
          if (dy.current > 100) onClose();
          y0.current = null;
        }}
      >
        <div className="sheet__handle">
          <span />
        </div>
        <div className="sheet__cover">
          <div className="sheet__nav">
            <button
              className="round-btn round-btn--sm"
              type="button"
              aria-label="Previous member"
              onClick={() => step(-1)}
            >
              <Icon name="chevL" />
            </button>
            <button
              className="round-btn round-btn--sm"
              type="button"
              aria-label="Next member"
              onClick={() => step(1)}
            >
              <Icon name="chevR" />
            </button>
            <button className="round-btn round-btn--sm" type="button" aria-label="Close" onClick={onClose}>
              <Icon name="close" />
            </button>
          </div>
          {cur && <span className="sheet__pos">{`${pad(i + 1)} / ${pad(cur.ids.length)}`}</span>}
        </div>
        {m && (
          <div className="sheet__body">
            <div className="sheet__head">
              <div className="sheet__avatar">
                <Ph p={m} />
              </div>
              <div>
                {m.role && (
                  <span className="badge">
                    <Icon name="star" />
                    {m.role}
                  </span>
                )}
                <h2 className="sheet__name" id="sheetName">
                  {m.name}
                </h2>
                <p className="sheet__biz">{m.businessName}</p>
              </div>
            </div>
            <div className="sheet__facts">
              <div>
                <span className="tile tile--sm">
                  <Icon name="briefcase" />
                </span>
                <div>
                  <dt>Category</dt>
                  <dd>{m.category ?? 'Member business'}</dd>
                </div>
              </div>
              <div>
                <span className="tile tile--sm">
                  <Icon name="award" />
                </span>
                <div>
                  <dt>Chapter role</dt>
                  <dd>{m.role ?? 'Member'}</dd>
                </div>
              </div>
            </div>
            {(m.whatsapp || m.phone) && (
              <div className="sheet__contact">
                <ContactButtons name={m.name} whatsapp={m.whatsapp} phone={m.phone} />
              </div>
            )}
            {m.tagline && (
              <div className="sheet__block">
                <p className="label">About</p>
                <p>{m.tagline}</p>
              </div>
            )}
            {m.refer && (
              <div className="sheet__block">
                <p className="label">A good referral is</p>
                <p>{m.refer}</p>
              </div>
            )}
            <div className="sheet__actions">
              <button className="btn btn--primary btn--block" type="button" onClick={() => onIntro(m)}>
                Request an introduction{' '}
                <span className="btn__ic">
                  <Icon name="arrow" />
                </span>
              </button>
              <Link className="btn btn--secondary" href={m.href as Route}>
                Full profile
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function Search({
  open,
  roster,
  onClose,
  onPick,
}: {
  open: boolean;
  roster: RosterMember[];
  onClose: () => void;
  onPick: (id: number) => void;
}) {
  const [q, setQ] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!open) return;
    setQ('');
    setActiveIdx(0);
    const t = setTimeout(() => input.current?.focus(), 50);
    return () => clearTimeout(t);
  }, [open]);
  const term = q.trim().toLowerCase();
  const list = roster.filter(
    (m) =>
      !term || `${m.name} ${m.businessName} ${m.category ?? ''} ${m.role ?? ''}`.toLowerCase().includes(term),
  );
  const cur = Math.min(activeIdx, Math.max(0, list.length - 1));
  return (
    <div className={`search${open ? ' is-open' : ''}`} aria-hidden={!open}>
      <div className="search__scrim" onClick={onClose} />
      <div className="search__panel" role="dialog" aria-modal="true" aria-label="Find a member">
        <div className="search__bar">
          <span>
            <Icon name="search" />
          </span>
          <input
            ref={input}
            type="search"
            placeholder="Search members, businesses, categories"
            autoComplete="off"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setActiveIdx(0);
            }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setActiveIdx(Math.min(list.length - 1, cur + 1));
              }
              if (e.key === 'ArrowUp') {
                e.preventDefault();
                setActiveIdx(Math.max(0, cur - 1));
              }
              if (e.key === 'Enter' && list[cur]) onPick(list[cur].id);
            }}
          />
          <button className="search__esc" type="button" onClick={onClose}>
            Esc
          </button>
        </div>
        <div className="search__results">
          {list.length ? (
            list.map((m, i) => (
              <button
                key={m.id}
                className={`sres${i === cur ? ' is-active' : ''}`}
                type="button"
                onClick={() => onPick(m.id)}
              >
                <Ph p={m} sizes="44px" />
                <span>
                  <b>{m.name}</b>
                  <small>{m.businessName}</small>
                </span>
                <i>{m.category ?? firstName(m.name)}</i>
              </button>
            ))
          ) : (
            <p className="search__empty">No member found</p>
          )}
        </div>
      </div>
    </div>
  );
}
