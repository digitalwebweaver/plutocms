'use client';

import { useState } from 'react';
import { Icon } from '@/components/ui/icon';

/**
 * FAQ accordion (template). Its own small module: member and contact pages use it without loading the home
 * page's islands (6D).
 */
export function Faq({ items, reveal = true }: { items: { q: string; a: string }[]; reveal?: boolean }) {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <div className="faq">
      {items.map((f, i) => (
        <div key={f.q} className={`faq__item${reveal ? ' reveal' : ''}${open === i ? ' is-open' : ''}`}>
          <button
            className="faq__q"
            type="button"
            aria-expanded={open === i}
            onClick={() => setOpen(open === i ? null : i)}
          >
            <span>{f.q}</span>
            <span>
              <Icon name="plus" />
            </span>
          </button>
          <div className="faq__a">
            <div>
              <p>{f.a}</p>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
