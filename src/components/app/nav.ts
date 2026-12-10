import type { Route } from 'next';
import type { AppTab } from './app-shell';

/** Tab sets per role (FR-APP-002, plan/11 §3). Pages behind tabs arrive in later sub-phases. */
const r = (path: string) => path as Route;

export function tabsFor(actor: { isSuperAdmin: boolean; ltRoles: unknown[] }): AppTab[] {
  if (actor.isSuperAdmin) {
    return [
      { href: r('/admin'), label: 'Dashboard', icon: 'home', exact: true },
      { href: r('/lt'), label: 'Chapter', icon: 'users' },
      { href: r('/admin/settings'), label: 'Settings', icon: 'settings' },
      { href: r('/lt/audit'), label: 'Activity', icon: 'list' },
      { href: r('/admin/profile'), label: 'Profile', icon: 'user' },
    ];
  }
  const tabs: AppTab[] = [
    { href: r('/app'), label: 'Home', icon: 'home', exact: true },
    { href: r('/app/page'), label: 'My Page', icon: 'edit' },
    { href: r('/app/enquiries'), label: 'Enquiries', icon: 'inbox' },
    { href: r('/app/insights'), label: 'Insights', icon: 'chart' },
    { href: r('/app/profile'), label: 'Profile', icon: 'user' },
  ];
  if (actor.ltRoles.length) tabs.splice(4, 0, { href: r('/lt'), label: 'Chapter', icon: 'users' });
  return tabs;
}

/** "Good morning" in the chapter's time zone. */
export function greeting(now = new Date(), tz = 'Asia/Kolkata') {
  const h = Number(
    new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hour12: false, timeZone: tz }).format(now),
  );
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}
