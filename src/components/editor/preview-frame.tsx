'use client';

import { useEffect, useRef, useState } from 'react';
import { buttonClass } from '@/components/ui/button';
import { SegmentedControl } from '@/components/ui/controls';
import { Icon } from '@/components/ui/icon';

const WIDTH = { mobile: 390, desktop: 1280 } as const;
const PHONE_H = 844;

/**
 * FR-APP-005: the draft page in a real iframe at phone (390) or desktop (1280) width, so the page's own
 * breakpoints apply. Scaled to fit the screen's width; the frame fills the screen's height and scrolls,
 * so the whole page can be checked. "Open full size" shows it in its own tab.
 */
export function PreviewFrame({ src }: { src: string }) {
  const [view, setView] = useState<keyof typeof WIDTH>('mobile');
  const box = useRef<HTMLDivElement>(null);
  const [space, setSpace] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () =>
      setSpace({
        w: el.clientWidth,
        // Room left below the frame's top edge (minus the tab bar on phones).
        h: Math.max(
          420,
          window.innerHeight - el.getBoundingClientRect().top - (window.innerWidth < 1024 ? 96 : 24),
        ),
      });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    window.addEventListener('resize', measure);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, []);

  const phone = view === 'mobile';
  const bezel = phone ? 24 : 0;
  const w = WIDTH[view];
  const scale = space.w ? Math.min(1, (space.w - bezel) / w, phone ? (space.h - bezel) / PHONE_H : 1) : 1;
  // Desktop: as tall as the screen allows; the page scrolls inside.
  const innerH = phone ? PHONE_H : Math.round((space.h || 800) / scale);
  const tiny = !phone && scale < 0.45;

  return (
    <div className="flex flex-col items-center gap-4">
      <div className="flex flex-wrap items-center justify-center gap-3">
        <SegmentedControl
          label="Preview size"
          value={view}
          onChange={setView}
          options={[
            { value: 'mobile', label: 'Phone' },
            { value: 'desktop', label: 'Desktop' },
          ]}
        />
        <a href={src} target="_blank" rel="noopener" className={buttonClass('secondary', 'sm')}>
          <Icon name="external" /> Open full size
        </a>
      </div>
      {tiny && (
        <p className="text-center text-sm text-muted">
          This is the computer layout, shrunk to fit. Turn your phone sideways or open this on a computer for
          a closer look.
        </p>
      )}
      <div ref={box} className="flex w-full justify-center">
        <div
          className={
            phone
              ? 'rounded-[44px] bg-ink p-3 shadow-md'
              : 'overflow-hidden rounded-card border border-line bg-white shadow-md'
          }
          style={{ width: w * scale + bezel, height: innerH * scale + bezel }}
        >
          <div
            className={phone ? 'overflow-hidden rounded-[32px] bg-white' : ''}
            style={{ width: w * scale, height: innerH * scale }}
          >
            <iframe
              key={view}
              src={src}
              title={`Preview of your page (${phone ? 'phone' : 'desktop'})`}
              className="origin-top-left border-0"
              style={{ width: w, height: innerH, transform: `scale(${scale})` }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
