'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { BottomSheet } from '@/components/ui/overlay';

/** Registers public/sw.js (production builds only; dev reloads would fight a cache). */
export function ServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return;
    navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {});
  }, []);
  return null;
}

const subscribeOnline = (cb: () => void) => {
  window.addEventListener('online', cb);
  window.addEventListener('offline', cb);
  return () => {
    window.removeEventListener('online', cb);
    window.removeEventListener('offline', cb);
  };
};

/** "You're offline" strip under the app bar (plan/11 §2). */
export function OfflineBanner() {
  const online = useSyncExternalStore(
    subscribeOnline,
    () => navigator.onLine,
    () => true,
  );
  if (online) return null;
  return (
    <p
      role="status"
      className="fixed inset-x-0 top-[calc(56px+var(--sat))] z-20 flex items-center justify-center gap-2 bg-ink/90 px-4 py-2 text-[13px] font-semibold text-white backdrop-blur lg:left-[264px]"
    >
      <Icon name="alert" /> You’re offline. Changes can’t be saved until you’re back online.
    </p>
  );
}

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
const DISMISSED = 'pwa-install-dismissed';

/**
 * Install once (plan/11 §2): Android/desktop Chrome use the browser's install dialog; iPhone gets a
 * short "Share → Add to Home Screen" sheet. Never shown inside the installed app or after "Not now".
 */
export function InstallPrompt() {
  const [event, setEvent] = useState<InstallEvent | null>(null);
  const [ios, setIos] = useState(false);
  const [sheet, setSheet] = useState(false);

  useEffect(() => {
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone;
    if (standalone || localStorage.getItem(DISMISSED)) return;
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setEvent(e as InstallEvent);
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    // iOS Safari has no install event; it installs from the Share menu.
    if (/iPhone|iPad|iPod/.test(navigator.userAgent)) setIos(true);
    return () => window.removeEventListener('beforeinstallprompt', onPrompt);
  }, []);

  const dismiss = () => {
    localStorage.setItem(DISMISSED, '1');
    setEvent(null);
    setIos(false);
    setSheet(false);
  };
  if (!event && !ios) return null;

  return (
    <>
      <div
        role="region"
        aria-label="Install the app"
        className="fixed inset-x-3 bottom-[calc(76px+var(--sab))] z-30 flex items-center gap-3 rounded-card border border-line bg-surface p-3 shadow-lg lg:inset-x-auto lg:right-6 lg:bottom-6 lg:w-[380px]"
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- tiny static icon */}
        <img src="/pwa/icon-192.png" alt="" width={44} height={44} className="rounded-[12px]" />
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-bold text-ink">Add LVB Pluto to your home screen</span>
          <span className="block text-[13px] text-muted">Opens like an app, full screen.</span>
        </span>
        <Button
          size="sm"
          onClick={async () => {
            if (event) {
              await event.prompt();
              await event.userChoice;
              dismiss();
            } else setSheet(true);
          }}
        >
          Install
        </Button>
        <button
          type="button"
          onClick={dismiss}
          aria-label="Not now"
          className="inline-flex size-9 items-center justify-center rounded-full text-muted hover:bg-tint"
        >
          <Icon name="close" />
        </button>
      </div>
      <BottomSheet
        open={sheet}
        onClose={() => setSheet(false)}
        title="Install on iPhone"
        description="Two taps in Safari:"
        footer={
          <Button block onClick={dismiss}>
            Done
          </Button>
        }
      >
        <ol className="flex flex-col gap-3 text-ink">
          <li className="flex items-center gap-3">
            <span className="inline-flex size-9 items-center justify-center rounded-full bg-brand-soft text-brand">
              <Icon name="share" />
            </span>
            Tap <strong>Share</strong> in the toolbar.
          </li>
          <li className="flex items-center gap-3">
            <span className="inline-flex size-9 items-center justify-center rounded-full bg-brand-soft text-brand">
              <Icon name="plus" />
            </span>
            Choose <strong>Add to Home Screen</strong>.
          </li>
        </ol>
      </BottomSheet>
    </>
  );
}

/**
 * Screen transitions with the browser's View Transitions API (plan/11 §2): tabs cross-fade, pushed
 * screens slide in from the right, Back slides out. No animation library; reduced motion and browsers
 * without the API navigate instantly.
 */
export function ViewTransitions() {
  const router = useRouter();
  const path = usePathname();
  const done = useRef<(() => void) | null>(null);

  useEffect(() => {
    done.current?.();
    done.current = null;
  }, [path]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element).closest?.('a[href]');
      if (!(a instanceof HTMLAnchorElement) || a.target || a.hasAttribute('download')) return;
      const url = new URL(a.href);
      if (url.origin !== location.origin || url.pathname === location.pathname) return;
      if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      e.preventDefault();
      document.documentElement.dataset.nav = a.closest('nav[aria-label="Main"]')
        ? 'tab'
        : a.getAttribute('aria-label') === 'Back'
          ? 'back'
          : 'push';
      document.startViewTransition(
        () =>
          new Promise<void>((resolve) => {
            done.current = resolve;
            router.push(`${url.pathname}${url.search}${url.hash}` as never);
            setTimeout(resolve, 1500); // slow network: don't hold the old screen frozen
          }),
      );
    };
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, [router]);

  return null;
}
