'use client';

import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { Route } from 'next';
import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { Icon, type IconName } from '@/components/ui/icon';
import { Toaster } from '@/components/ui/toast';
import { InstallPrompt, OfflineBanner, ServiceWorker, ViewTransitions } from './pwa';

export type AppTab = {
  href: Route;
  label: string;
  icon: IconName;
  /** Count bubble (new enquiries, pending approvals). */
  badge?: number;
  /** Match the path exactly (e.g. Home at /app shouldn't light up on /app/page). */
  exact?: boolean;
};

const isActive = (path: string, t: AppTab) =>
  t.exact ? path === t.href : path === t.href || path.startsWith(`${t.href}/`);

function Badge({ n, className }: { n?: number; className?: string }) {
  if (!n) return null;
  return (
    <span
      className={cn(
        'inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-danger px-1 text-[11px] leading-none font-bold text-white tabular-nums',
        className,
      )}
    >
      {n > 99 ? '99+' : n}
      <span className="sr-only"> new</span>
    </span>
  );
}

/** Mobile bottom tab bar (< 1024px). Active: brand colour + gold dot (design.md §4). */
export function BottomTabBar({ tabs }: { tabs: AppTab[] }) {
  const path = usePathname();
  return (
    <nav
      aria-label="Main"
      data-chrome="tabbar"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/95 pb-safe shadow-up backdrop-blur-lg lg:hidden"
    >
      <ul className="grid" style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}>
        {tabs.map((t) => {
          const on = isActive(path, t);
          return (
            <li key={t.href}>
              <Link
                href={t.href}
                aria-current={on ? 'page' : undefined}
                className={cn(
                  'relative flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-bold transition-colors select-none',
                  on ? 'text-brand' : 'text-muted active:text-ink',
                )}
              >
                <span className="relative">
                  <Icon
                    name={t.icon}
                    className={cn(
                      'text-[23px] transition-transform duration-300 ease-[var(--ease-spring)]',
                      on && '-translate-y-0.5 scale-110',
                    )}
                  />
                  <Badge n={t.badge} className="absolute -top-1.5 -right-3" />
                </span>
                <span className="max-w-full truncate px-0.5">{t.label}</span>
                {on && (
                  <span
                    aria-hidden="true"
                    className="absolute bottom-1.5 size-[5px] rounded-full bg-accent"
                  />
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** Desktop sidebar (≥ 1024px). */
export function Sidebar({ tabs, user }: { tabs: AppTab[]; user: { name: string; role: string } }) {
  const path = usePathname();
  return (
    <aside
      data-chrome="sidebar"
      className="sticky top-0 hidden h-dvh flex-col bg-brand-deep text-white lg:flex"
    >
      <div className="px-6 pt-7 pb-6">
        <Image
          src="/brand/logo.png"
          alt="LVB Vadodara | Pluto"
          width={150}
          height={52}
          className="brightness-0 invert"
          priority
        />
      </div>
      <nav aria-label="Main" className="flex-1 overflow-y-auto px-3">
        <ul className="flex flex-col gap-1">
          {tabs.map((t) => {
            const on = isActive(path, t);
            return (
              <li key={t.href}>
                <Link
                  href={t.href}
                  aria-current={on ? 'page' : undefined}
                  className={cn(
                    'relative flex min-h-11 items-center gap-3 rounded-input px-3 text-[15px] font-semibold transition-colors',
                    on ? 'bg-white/12 text-white' : 'text-on-dark hover:bg-white/6 hover:text-white',
                  )}
                >
                  {on && (
                    <span
                      aria-hidden="true"
                      className="absolute top-2 bottom-2 left-0 w-[3px] rounded-full bg-accent"
                    />
                  )}
                  <Icon name={t.icon} className="text-xl" />
                  <span className="flex-1">{t.label}</span>
                  <Badge n={t.badge} />
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      <div className="m-3 flex items-center gap-3 rounded-card bg-white/8 p-3">
        <span className="inline-flex size-10 flex-none items-center justify-center rounded-full bg-grad font-bold">
          {user.name.charAt(0)}
        </span>
        <span className="min-w-0">
          <span className="block truncate text-sm font-bold">{user.name}</span>
          <span className="block truncate text-xs text-on-dark">{user.role}</span>
        </span>
      </div>
    </aside>
  );
}

/** Translucent top bar with safe-area padding. Back chevron on pushed screens. */
export function AppBar({ title, back, actions }: { title?: string; back?: Route; actions?: ReactNode }) {
  return (
    <header className="sticky top-0 z-30 border-b border-line/80 bg-surface/95 pt-safe backdrop-blur-lg">
      <div className="mx-auto flex h-14 max-w-[1100px] items-center gap-1 px-2 lg:px-8">
        {back && (
          <Link
            href={back}
            aria-label="Back"
            className="inline-flex size-11 items-center justify-center rounded-full text-2xl text-brand hover:bg-tint"
          >
            <Icon name="chevL" />
          </Link>
        )}
        <p
          data-appbar-title
          className={cn('min-w-0 flex-1 truncate text-[17px] font-bold text-ink', !back && 'pl-2 lg:pl-0')}
        >
          {title}
        </p>
        {actions && <div className="flex items-center gap-1">{actions}</div>}
      </div>
    </header>
  );
}

/** Content column for an app screen: large title + body, max 1100px. */
export function AppPage({
  title,
  subtitle,
  children,
}: {
  title?: string;
  subtitle?: string;
  children: ReactNode;
}) {
  return (
    <main className="mx-auto w-full max-w-[1100px] flex-1 px-4 pt-4 pb-8 lg:px-8 lg:pt-8">
      {title && (
        <div className="mb-5" data-large-title>
          <h1 className="text-[28px] leading-tight font-extrabold tracking-tight text-ink">{title}</h1>
          {subtitle && <p className="mt-1 text-muted">{subtitle}</p>}
        </div>
      )}
      {children}
    </main>
  );
}

/** Full logged-in layout: sidebar ≥ 1024px, bottom tab bar below (plan/11 §3). */
export function AppShell({
  tabs,
  user,
  children,
}: {
  tabs: AppTab[];
  user: { name: string; role: string };
  children: ReactNode;
}) {
  return (
    <div data-app-shell className="min-h-dvh bg-tint lg:grid lg:grid-cols-[264px_minmax(0,1fr)]">
      <Sidebar tabs={tabs} user={user} />
      <div className="flex min-h-dvh min-w-0 flex-col pb-[calc(64px+var(--sab))] lg:pb-0">{children}</div>
      <BottomTabBar tabs={tabs} />
      <OfflineBanner />
      <InstallPrompt />
      <Toaster />
      <ServiceWorker />
      <ViewTransitions />
    </div>
  );
}
