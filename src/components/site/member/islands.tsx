'use client';

import { useEffect, useRef, useState } from 'react';
import { Icon } from '@/components/ui/icon';

/** FR-SITE-016: the address isn't in the HTML until a visitor taps (keeps most scrapers out). */
export function RevealEmail({
  user,
  domain,
  className,
}: {
  user: string;
  domain: string;
  className?: string;
}) {
  const [shown, setShown] = useState(false);
  const email = `${user}@${domain}`;
  const inner = (label: string) => (
    <>
      <span>
        <Icon name="mail" />
      </span>
      {label}
    </>
  );
  return shown ? (
    <a href={`mailto:${email}`} className={className}>
      {inner(email)}
    </a>
  ) : (
    <button type="button" onClick={() => setShown(true)} className={className} data-track="email">
      {inner('Email')}
    </button>
  );
}

/** YouTube loads only after a tap, from youtube-nocookie.com (privacy, page weight). Template .mp-video. */
export function YouTube({ id, title }: { id: string; title: string }) {
  const [play, setPlay] = useState(false);
  return (
    <div className={`mp-video reveal${play ? ' is-playing' : ''}`}>
      {play ? (
        <iframe
          src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`}
          title={title || 'Video'}
          allow="autoplay; encrypted-media; picture-in-picture"
          allowFullScreen
        />
      ) : (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element -- YouTube's own thumbnail */}
          <img src={`https://i.ytimg.com/vi/${id}/hqdefault.jpg`} alt="" loading="lazy" />
          <button
            className="mp-video__play"
            type="button"
            aria-label={`Play ${title}`}
            onClick={() => setPlay(true)}
          >
            <Icon name="play" />
          </button>
          {title && <span className="mp-video__t">{title}</span>}
        </>
      )}
    </div>
  );
}

const TRACKED = new Set([
  'call',
  'whatsapp',
  'email',
  'directions',
  'vcard',
  'share',
  'enquiry',
  'booking',
  'download',
]);

/** Sends a page view, and one event per tracked tap ([data-track]), with sendBeacon (never blocks). */
export function Tracker({ memberId }: { memberId: number }) {
  useEffect(() => {
    const send = (t: string) =>
      navigator.sendBeacon?.(
        '/api/track',
        JSON.stringify({ m: memberId, t, r: t === 'view' ? document.referrer : undefined }),
      );
    send('view');
    const onClick = (e: MouseEvent) => {
      const t = (e.target as Element).closest?.('[data-track]')?.getAttribute('data-track');
      if (t && TRACKED.has(t)) send(t);
    };
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, [memberId]);
  return null;
}

/** FR-SITE-004 Share: the phone's share sheet, or copy the link (tracked as `share`). Template .mp-share. */
export function ShareButton({ title }: { title: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      data-track="share"
      className="mp-share"
      aria-label="Share profile"
      onClick={async () => {
        const url = location.href.split('#')[0] ?? location.href;
        if (navigator.share && !window.matchMedia('(min-width: 900px)').matches) {
          await navigator.share({ title, url }).catch(() => undefined);
          return;
        }
        await navigator.clipboard?.writeText(url).catch(() => undefined);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }}
    >
      <Icon name={copied ? 'check' : 'share'} />
      <span aria-live="polite">{copied ? 'Link copied' : 'Share'}</span>
    </button>
  );
}

/** Sticky section nav: smooth scroll under the header + scroll-spy (template member.js). */
export function SectionNav({ items }: { items: { id: string; label: string }[] }) {
  const nav = useRef<HTMLElement>(null);
  const [active, setActive] = useState(items[0]?.id);
  useEffect(() => {
    const spy = new IntersectionObserver(
      (en) => en.forEach((x) => x.isIntersecting && setActive(x.target.id)),
      { rootMargin: '-35% 0px -60% 0px' },
    );
    items.forEach((s) => {
      const el = document.getElementById(s.id);
      if (el) spy.observe(el);
    });
    return () => spy.disconnect();
  }, [items]);
  useEffect(() => {
    const a = nav.current?.querySelector<HTMLElement>('a.is-active');
    const row = a?.parentElement;
    if (a && row)
      row.scrollTo({ left: a.offsetLeft - row.offsetWidth / 2 + a.offsetWidth / 2, behavior: 'smooth' });
  }, [active]);
  return (
    <nav className="mp-nav" ref={nav} aria-label="Page sections">
      <div className="container">
        <div className="mp-nav__in">
          {items.map((s) => (
            <a
              key={s.id}
              href={`#${s.id}`}
              className={s.id === active ? 'is-active' : undefined}
              onClick={(e) => {
                const t = document.getElementById(s.id);
                if (!t) return;
                e.preventDefault();
                const hdr = document.getElementById('hdr')?.offsetHeight ?? 0;
                window.scrollTo({
                  top: t.getBoundingClientRect().top + scrollY - hdr - (nav.current?.offsetHeight ?? 0) - 12,
                  behavior: 'smooth',
                });
                history.replaceState(null, '', `#${s.id}`);
              }}
            >
              {s.label}
            </a>
          ))}
        </div>
      </div>
    </nav>
  );
}

export type GalleryImg = { url: string; srcSet: string; alt: string; caption: string | null };

/** Gallery photos (.mp-products) with the template's lightbox. */
export function PhotoGrid({ items, business }: { items: GalleryImg[]; business: string }) {
  const [cur, setCur] = useState<number | null>(null);
  const step = (d: number) => setCur((c) => (c === null ? c : (c + d + items.length) % items.length));
  useEffect(() => {
    document.documentElement.classList.toggle('is-locked', cur !== null);
    if (cur === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setCur(null);
      if (e.key === 'ArrowRight') step(1);
      if (e.key === 'ArrowLeft') step(-1);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- step reads the latest list
  }, [cur]);
  const g = cur === null ? null : items[cur];
  return (
    <>
      <div className="mp-products">
        {items.map((p, i) => (
          <button
            key={i}
            className="mp-prod reveal"
            type="button"
            style={{ '--d': `${(i % 3) * 0.06}s` } as React.CSSProperties}
            onClick={() => setCur(i)}
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- pre-sized WebP variants */}
            <img
              src={p.url}
              srcSet={p.srcSet}
              sizes="(min-width: 900px) 240px, 50vw"
              alt={p.alt}
              loading="lazy"
            />
            <span className="mp-prod__cap">
              <b>{p.caption ?? ''}</b>
              <span>
                <Icon name="zoom" />
              </span>
            </span>
          </button>
        ))}
      </div>
      <div
        className={`lightbox${g ? ' is-open' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label="Photo"
        aria-hidden={!g}
        onClick={(e) => e.target === e.currentTarget && setCur(null)}
      >
        <button
          className="round-btn lightbox__close"
          type="button"
          aria-label="Close"
          onClick={() => setCur(null)}
        >
          <Icon name="close" />
        </button>
        <button
          className="round-btn lightbox__prev"
          type="button"
          aria-label="Previous"
          onClick={() => step(-1)}
        >
          <Icon name="chevL" />
        </button>
        {/* eslint-disable-next-line @next/next/no-img-element -- pre-sized WebP variants */}
        {g && <img className="lightbox__img" src={g.url} srcSet={g.srcSet} sizes="90vw" alt={g.alt} />}
        <button className="round-btn lightbox__next" type="button" aria-label="Next" onClick={() => step(1)}>
          <Icon name="chevR" />
        </button>
        {g && cur !== null && (
          <div className="lightbox__bar">
            <div>
              <b>{g.caption ?? g.alt}</b>
              <small>{business}</small>
            </div>
            <small>
              {cur + 1} / {items.length}
            </small>
          </div>
        )}
      </div>
    </>
  );
}

/**
 * Phones: one bottom bar at a time. While the hero's contact buttons are on screen the site tab bar shows;
 * once they scroll away the member's action bar (WhatsApp · Call · Enquire) replaces it.
 */
export function ActionBarSwap() {
  useEffect(() => {
    const target = document.querySelector('.mpa-acts');
    if (!target) return;
    const io = new IntersectionObserver(([e]) => {
      document.body.classList.toggle('mp-bar-on', !!e && !e.isIntersecting && e.boundingClientRect.top < 0);
    });
    io.observe(target);
    return () => {
      io.disconnect();
      document.body.classList.remove('mp-bar-on');
    };
  }, []);
  return null;
}
