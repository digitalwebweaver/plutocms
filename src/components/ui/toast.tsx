'use client';

import { useEffect, useState } from 'react';
import { cn } from '@/lib/cn';
import { Icon } from './icon';

type ToastItem = { id: number; message: string; tone: 'success' | 'error' | 'info' };
type Listener = (t: ToastItem) => void;

const listeners = new Set<Listener>();
let nextId = 1;

/** Show a toast from anywhere on the client. */
export function toast(message: string, tone: ToastItem['tone'] = 'success') {
  const t = { id: nextId++, message, tone };
  listeners.forEach((l) => l(t));
}

/** Mount once per layout. Sits above the bottom tab bar on phones. */
export function Toaster() {
  const [items, setItems] = useState<ToastItem[]>([]);
  useEffect(() => {
    const add: Listener = (t) => {
      setItems((x) => [...x.slice(-2), t]);
      setTimeout(() => setItems((x) => x.filter((i) => i.id !== t.id)), 3200);
    };
    listeners.add(add);
    return () => void listeners.delete(add);
  }, []);
  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-[calc(80px+var(--sab))] z-50 flex flex-col items-center gap-2 px-4 lg:bottom-6"
    >
      {items.map((t) => (
        <div
          key={t.id}
          className="pointer-events-auto flex max-w-md items-center gap-2.5 rounded-full bg-brand-deep px-4 py-3 text-sm font-semibold text-white shadow-md motion-safe:animate-toast-in"
        >
          <Icon
            name={t.tone === 'error' ? 'alert' : t.tone === 'info' ? 'info' : 'check'}
            className={cn('text-base', t.tone === 'error' ? 'text-danger-soft' : 'text-accent')}
          />
          {t.message}
        </div>
      ))}
    </div>
  );
}
