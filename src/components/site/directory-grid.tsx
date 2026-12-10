'use client';

import type { Route } from 'next';
import Link from 'next/link';
import { type ReactNode, useEffect, useState } from 'react';
import { Icon } from '@/components/ui/icon';
import type { RosterMember } from '@/server/services/chapter-home';
import { toast } from './chrome';
import { BizLogo, ContactButtons, Ph, catIcon } from './parts';

/**
 * Directory toolbar + cards (html/js/pages/members.js). Search asks the server (it also matches taglines
 * and "about" text; limited per IP, NFR-SEC-012); sort, view and "leadership only" work in the browser.
 */

const LT_EVENT = 'lvb:lt-only';
const ROLE_RANK = ['President', 'Vice President', 'Secretary', 'Treasurer'];

/** Sidebar switch; the grid listens (they sit in different columns of the template layout). */
export function LtSwitch() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const reset = (e: Event) => setOn((e as CustomEvent<boolean>).detail);
    window.addEventListener(`${LT_EVENT}:reset`, reset);
    return () => window.removeEventListener(`${LT_EVENT}:reset`, reset);
  }, []);
  return (
    <div className="fbox">
      <label className="switch">
        Leadership team only
        <input
          type="checkbox"
          checked={on}
          onChange={(e) => {
            setOn(e.target.checked);
            window.dispatchEvent(new CustomEvent(LT_EVENT, { detail: e.target.checked }));
          }}
        />
        <i />
      </label>
    </div>
  );
}

async function share(m: RosterMember) {
  const url = new URL(m.href, location.href).href;
  if (navigator.share && !window.matchMedia('(min-width: 900px)').matches) {
    await navigator
      .share({ title: `${m.name} · LVB Pluto`, text: m.businessName, url })
      .catch(() => undefined);
    return;
  }
  await navigator.clipboard?.writeText(url).then(
    () => toast('Profile link copied'),
    () => toast(url),
  );
}

export function DirectoryGrid({
  members,
  category,
  chips,
}: {
  members: RosterMember[];
  category?: string;
  chips: ReactNode;
}) {
  const [q, setQ] = useState('');
  const [ids, setIds] = useState<Set<number> | null>(null);
  const [state, setState] = useState<'idle' | 'busy' | 'limited' | 'error'>('idle');
  const [sort, setSort] = useState<'role' | 'az' | 'cat'>('role');
  const [view, setView] = useState<'cards' | 'compact'>('cards');
  const [ltOnly, setLtOnly] = useState(false);

  useEffect(() => {
    const on = (e: Event) => setLtOnly((e as CustomEvent<boolean>).detail);
    window.addEventListener(LT_EVENT, on);
    return () => window.removeEventListener(LT_EVENT, on);
  }, []);

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) {
      setIds(null);
      setState('idle');
      return;
    }
    const ctl = new AbortController();
    const t = setTimeout(async () => {
      setState('busy');
      try {
        const res = await fetch(`/api/members/search?q=${encodeURIComponent(term)}`, { signal: ctl.signal });
        if (res.status === 429) return setState('limited');
        if (!res.ok) return setState('error');
        setIds(new Set(((await res.json()) as { ids: number[] }).ids));
        setState('idle');
      } catch (e) {
        if ((e as Error).name !== 'AbortError') setState('error');
      }
    }, 250);
    return () => {
      clearTimeout(t);
      ctl.abort();
    };
  }, [q]);

  const bare = (n: string) => n.replace(/^(Dr|CA)\.?\s+/, '');
  const rank = (m: RosterMember) => (m.role ? ROLE_RANK.indexOf(m.role) + 1 || 5 : 9);
  const list = members
    .filter((m) => (!ids || ids.has(m.id)) && (!ltOnly || m.role))
    .sort((a, b) =>
      sort === 'az'
        ? bare(a.name).localeCompare(bare(b.name))
        : sort === 'cat'
          ? (a.category ?? '').localeCompare(b.category ?? '') || a.name.localeCompare(b.name)
          : rank(a) - rank(b),
    );
  const clear = () => {
    setQ('');
    setLtOnly(false);
    window.dispatchEvent(new CustomEvent(`${LT_EVENT}:reset`, { detail: false }));
  };

  return (
    <>
      <div className="dir__bar">
        <label className="search-field">
          <span>
            <Icon name="search" />
          </span>
          <span className="sr-only">Search members</span>
          <input
            type="search"
            placeholder="Search name, business or category"
            autoComplete="off"
            maxLength={80}
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </label>
        <label className="select">
          <Icon name="sort" />
          <select aria-label="Sort" value={sort} onChange={(e) => setSort(e.target.value as typeof sort)}>
            <option value="role">Leadership first</option>
            <option value="az">Name A–Z</option>
            <option value="cat">Category</option>
          </select>
        </label>
        <div className="seg" role="group" aria-label="View">
          {(['cards', 'compact'] as const).map((v) => (
            <button
              key={v}
              className={`seg__btn${view === v ? ' is-active' : ''}`}
              type="button"
              aria-pressed={view === v}
              onClick={() => setView(v)}
            >
              <Icon name={v === 'cards' ? 'grid' : 'list'} />
              {v === 'cards' ? 'Cards' : 'Compact'}
            </button>
          ))}
        </div>
      </div>
      <nav className="dir__mchips" aria-label="Categories">
        {chips}
      </nav>
      <div className="dir__meta">
        <p className="dir__count" aria-live="polite">
          {state === 'busy' ? (
            'Searching…'
          ) : state === 'limited' ? (
            'Too many searches. Please wait a minute.'
          ) : state === 'error' ? (
            'Search isn’t available right now.'
          ) : (
            <>
              Showing <b>{list.length}</b> of {members.length} members
              {category && (
                <>
                  {' '}
                  in <b>{category}</b>
                </>
              )}
            </>
          )}
        </p>
      </div>
      <div className={`dgrid${view === 'compact' ? ' is-compact' : ''}`} role="list" aria-label="Members">
        {list.map((m, i) => (
          <article
            key={m.id}
            className="dcard"
            role="listitem"
            style={{ animationDelay: `${Math.min(i * 50, 400)}ms` }}
          >
            <div className="dcard__head">
              <Link
                className="dcard__av"
                href={m.href as Route}
                data-open={m.id}
                data-list="members"
                aria-label={`Quick view ${m.name}`}
              >
                <Ph p={m} sizes="72px" />
              </Link>
              <div className="dcard__id">
                {m.role ? (
                  <span className="badge">
                    <Icon name="star" />
                    {m.role}
                  </span>
                ) : (
                  <span className="dcard__member">
                    <Icon name="users" />
                    Member
                  </span>
                )}
                <Link className="dcard__name" href={m.href as Route}>
                  {m.name}
                </Link>
                <span className="dcard__biz">
                  <BizLogo business={m.businessName} className="blogo--xs" />
                  <span>{m.businessName}</span>
                </span>
              </div>
              <button
                className="dcard__share"
                type="button"
                aria-label={`Share ${m.name}`}
                onClick={() => share(m)}
              >
                <Icon name="share" />
              </button>
            </div>
            <div className="dcard__body">
              {(m.category || m.city) && (
                <div className="dcard__tags">
                  {m.category && (
                    <span className="dcard__tag">
                      <Icon name={catIcon(m.category)} />
                      {m.category}
                    </span>
                  )}
                  {m.city && <span className="dcard__tag dcard__tag--soft">{m.city}</span>}
                </div>
              )}
              {m.tagline && <p className="dcard__about">{m.tagline}</p>}
              {m.refer && (
                <p className="dcard__refer">
                  <b>
                    <Icon name="handshake" />
                    Good referral
                  </b>
                  {m.refer}
                </p>
              )}
            </div>
            {(m.whatsapp || m.phone) && (
              <div className="dcard__contact">
                <ContactButtons name={m.name} whatsapp={m.whatsapp} phone={m.phone} />
              </div>
            )}
            <div className="dcard__foot">
              <Link className="dcard__link" href={m.href as Route}>
                View full profile <Icon name="arrow" />
              </Link>
              <button className="dcard__link dcard__link--muted" type="button" data-intro={m.id}>
                <Icon name="handshake" />
                Request intro
              </button>
            </div>
          </article>
        ))}
      </div>
      {list.length === 0 && state === 'idle' && (
        <div className="empty">
          <span className="tile">
            <Icon name="search" />
          </span>
          <p>{members.length ? 'No member matches your filters.' : 'Member pages are being set up.'}</p>
          {members.length > 0 && (
            <button className="btn btn--secondary btn--sm" type="button" onClick={clear}>
              Clear filters
            </button>
          )}
        </div>
      )}
    </>
  );
}
