'use client';

import type { Route } from 'next';
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppBar } from '@/components/app/app-shell';
import { Icon } from '@/components/ui/icon';
import type { SaveState } from '@/server/actions/page';

type Status = { kind: 'idle' | 'saving' | 'saved' | 'error'; message?: string };
const Ctx = createContext<(s: Status) => void>(() => {});

/** Editor screen: app bar with the save indicator, optional LT banner (FR-APP-017), content. */
export function EditorScreen({
  title,
  back,
  banner,
  children,
}: {
  title: string;
  back: Route;
  banner?: string;
  children: ReactNode;
}) {
  const [status, setStatus] = useState<Status>({ kind: 'idle' });
  return (
    <Ctx.Provider value={setStatus}>
      <AppBar title={title} back={back} actions={<SaveIndicator status={status} />} />
      {banner && <EditingBanner text={banner} />}
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 pt-4 pb-10 lg:px-8 lg:pt-8">{children}</main>
    </Ctx.Provider>
  );
}

export function EditingBanner({ text }: { text: string }) {
  return (
    <p
      role="note"
      className="flex items-center gap-2 bg-accent px-4 py-2.5 text-sm font-bold text-ink lg:px-8"
    >
      <Icon name="edit" className="flex-none" /> {text}
    </p>
  );
}

function SaveIndicator({ status }: { status: Status }) {
  const label =
    status.kind === 'saving'
      ? 'Saving…'
      : status.kind === 'saved'
        ? 'Saved'
        : status.kind === 'error'
          ? 'Not saved'
          : '';
  return (
    <span
      role="status"
      aria-live="polite"
      className={`inline-flex min-h-8 items-center gap-1.5 rounded-full px-3 text-[13px] font-bold ${
        status.kind === 'error' ? 'bg-danger-soft text-danger' : 'text-muted'
      }`}
    >
      {status.kind === 'saved' && <Icon name="check" className="text-success" />}
      {status.kind === 'error' && <Icon name="alert" />}
      {label}
    </span>
  );
}

/**
 * Debounced auto-save (FR-APP-006): saves `value` 800 ms after the last change and reports to the app bar.
 * Skips the first render, so opening an editor never writes.
 */
export function useAutosave<T>(value: T, save: (v: T) => Promise<SaveState>, delay = 800) {
  const report = useContext(Ctx);
  const [state, setState] = useState<SaveState>({});
  const first = useRef(true);
  const latest = useRef(save);
  latest.current = save;
  const json = JSON.stringify(value);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    report({ kind: 'saving' });
    const t = setTimeout(async () => {
      const res = await latest.current(JSON.parse(json) as T);
      setState(res);
      report(res.ok ? { kind: 'saved' } : { kind: 'error', message: res.error });
    }, delay);
    return () => clearTimeout(t);
  }, [json, delay, report]);

  return state;
}

/** For one-off actions (add service, change photo): report saving/saved around a call. */
export function useReport() {
  const report = useContext(Ctx);
  return async (fn: () => Promise<SaveState>) => {
    report({ kind: 'saving' });
    const res = await fn();
    report(res.ok ? { kind: 'saved' } : { kind: 'error', message: res.error });
    return res;
  };
}
