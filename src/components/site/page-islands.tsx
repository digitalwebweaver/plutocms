'use client';

import { useEffect, useRef, useState } from 'react';
import { Icon } from '@/components/ui/icon';
import { IMG_WIDTHS, optimized } from '@/lib/img';
import { EventCard, type EventItem } from './event-card';

/** Events and gallery page behaviour, ported from html/js/pages/events.js and gallery.js. */

export function EventTabs({ events }: { events: (EventItem & { upcoming: boolean })[] }) {
  const [tab, setTab] = useState<'all' | 'up' | 'past'>('all');
  const tabs = [
    { k: 'all' as const, l: 'All', n: events.length },
    { k: 'up' as const, l: 'Upcoming', n: events.filter((e) => e.upcoming).length },
    { k: 'past' as const, l: 'Past', n: events.filter((e) => !e.upcoming).length },
  ];
  const shown = events.filter((e) => tab === 'all' || (tab === 'up' ? e.upcoming : !e.upcoming));
  return (
    <>
      <div className="tabs" role="tablist">
        {tabs.map((t) => (
          <button
            key={t.k}
            type="button"
            role="tab"
            aria-selected={t.k === tab}
            className={t.k === tab ? 'is-active' : undefined}
            onClick={() => setTab(t.k)}
          >
            {t.l}
            <small>{t.n}</small>
          </button>
        ))}
      </div>
      <div className="egrid" tabIndex={0}>
        {shown.map((e, i) => (
          <EventCard key={`${tab}-${i}`} e={e} i={i} status={e.upcoming ? 'up' : 'past'} />
        ))}
      </div>
      {shown.length === 0 && (
        <div className="empty empty--events">
          <span className="tile">
            <Icon name="calendar" />
          </span>
          <p>No upcoming events announced yet.</p>
          <a
            className="btn btn--secondary btn--sm"
            href="https://www.instagram.com/lvbpluto"
            target="_blank"
            rel="noopener"
          >
            Follow us on Instagram
          </a>
        </div>
      )}
    </>
  );
}

export type Photo = { img: string; album: string; caption: string };

export function Gallery({ photos }: { photos: Photo[] }) {
  const albums = ['All', ...new Set(photos.map((p) => p.album))];
  const [album, setAlbum] = useState('All');
  const [cur, setCur] = useState<number | null>(null);
  const x0 = useRef<number | null>(null);
  const list = photos.filter((p) => album === 'All' || p.album === album);
  const step = (dir: number) => setCur((c) => (c === null ? c : (c + dir + list.length) % list.length));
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
    // eslint-disable-next-line react-hooks/exhaustive-deps -- step reads the latest list length
  }, [cur]);
  const g = cur === null ? null : list[cur];
  return (
    <>
      <div className="gfilters">
        {albums.map((a) => (
          <button
            key={a}
            type="button"
            className={`chipf${a === album ? ' is-active' : ''}`}
            onClick={() => setAlbum(a)}
          >
            <span>
              <Icon name={a === 'All' ? 'grid' : 'image'} />
            </span>
            {a} <small>{a === 'All' ? photos.length : photos.filter((p) => p.album === a).length}</small>
          </button>
        ))}
      </div>
      <div className="masonry">
        {list.map((p, i) => (
          <button
            key={`${album}-${p.img}`}
            className="gitem"
            type="button"
            style={{ animationDelay: `${i * 60}ms` }}
            onClick={() => setCur(i)}
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- chapter photos */}
            <img
              {...optimized(p.img, IMG_WIDTHS.card)}
              sizes="(min-width: 900px) 33vw, 50vw"
              alt={p.caption}
              loading="lazy"
            />
            <span className="gitem__cap">
              <span>
                <b>{p.caption}</b>
                <small>{p.album}</small>
              </span>
              <span>
                <Icon name="zoom" />
              </span>
            </span>
          </button>
        ))}
      </div>
      <div
        className={`lightbox${g ? ' is-open' : ''}`}
        aria-hidden={!g}
        role="dialog"
        aria-modal="true"
        aria-label="Photo viewer"
        onClick={(e) => e.target === e.currentTarget && setCur(null)}
        onTouchStart={(e) => (x0.current = e.touches[0]?.clientX ?? null)}
        onTouchEnd={(e) => {
          if (x0.current === null) return;
          const dx = (e.changedTouches[0]?.clientX ?? x0.current) - x0.current;
          x0.current = null;
          if (Math.abs(dx) > 50) step(dx < 0 ? 1 : -1);
        }}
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
        {/* eslint-disable-next-line @next/next/no-img-element -- chapter photos */}
        {g && (
          <img
            className="lightbox__img"
            {...optimized(g.img, IMG_WIDTHS.hero)}
            sizes="90vw"
            alt={g.caption}
          />
        )}
        <button className="round-btn lightbox__next" type="button" aria-label="Next" onClick={() => step(1)}>
          <Icon name="chevR" />
        </button>
        {g && cur !== null && (
          <div className="lightbox__bar">
            <div>
              <b>{g.caption}</b>
              <small>{g.album}</small>
            </div>
            <small>
              {cur + 1} / {list.length}
            </small>
          </div>
        )}
      </div>
    </>
  );
}

/** Google Maps loads only after a tap (privacy and page weight, like video embeds, FR-SITE-008). */
export function MapEmbed({ query, title }: { query: string; title: string }) {
  const [on, setOn] = useState(false);
  return on ? (
    <iframe title={title} src={`https://www.google.com/maps?q=${encodeURIComponent(query)}&output=embed`} />
  ) : (
    <div className="cmap__ph">
      <span className="tile tile--glass">
        <Icon name="pin" />
      </span>
      <button className="btn btn--light btn--sm" type="button" onClick={() => setOn(true)}>
        Show map
      </button>
      <small>Loads Google Maps</small>
    </div>
  );
}
