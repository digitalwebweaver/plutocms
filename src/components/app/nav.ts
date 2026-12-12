import type { Route } from 'next';
import type { AppTab } from './app-shell';

/**
 * Navigation per role (FR-APP-002, plan/11 §3). Owner request 2026-12-12: the desktop sidebar lists every
 * area, grouped by job (People first); phones keep a short tab bar, and the Super Admin's "More" tab lists
 * the rest. Items only appear when the person may open the page (same permission as the page guard).
 */
const r = (path: string) => path as Route;

export type NavGroup = { title?: string; items: AppTab[] };
export type Nav = { tabs: AppTab[]; groups: NavGroup[] };

/** Permission keys the chapter pages check (src/app/(lt)/lt/<area>/page.tsx). */
export type NavPermission =
  | 'profile.edit.any'
  | 'membership.manage'
  | 'approval.act'
  | 'enquiry.visitor.manage'
  | 'team.manage'
  | 'lt_term.manage'
  | 'member.create'
  | 'chapter_home.edit'
  | 'announcement.send'
  | 'analytics.chapter'
  | 'audit.view';

export const NAV_PERMISSIONS: NavPermission[] = [
  'profile.edit.any',
  'membership.manage',
  'approval.act',
  'enquiry.visitor.manage',
  'team.manage',
  'lt_term.manage',
  'member.create',
  'chapter_home.edit',
  'announcement.send',
  'analytics.chapter',
  'audit.view',
];

type Actor = { isSuperAdmin: boolean; ltRoles: unknown[] };
type Opts = {
  can?: ReadonlySet<NavPermission>;
  counts?: { approvals?: number; visitors?: number; enquiries?: number };
};

const VIEW_SITE: AppTab = { href: r('/'), label: 'View website', icon: 'external', newTab: true };

/** People / Chapter / Reports: the chapter areas, filtered by permission. */
function chapterGroups(can: ReadonlySet<NavPermission>, counts: Opts['counts'] = {}): NavGroup[] {
  const pick = (items: (AppTab & { need: NavPermission })[]): AppTab[] =>
    items.filter((i) => can.has(i.need));
  return [
    {
      title: 'People',
      items: pick([
        { href: r('/lt/members'), label: 'Members', icon: 'users', need: 'profile.edit.any' },
        { href: r('/lt/membership'), label: 'Membership', icon: 'calendar', need: 'membership.manage' },
        {
          href: r('/lt/approvals'),
          label: 'Approvals',
          icon: 'check',
          badge: counts.approvals,
          need: 'approval.act',
        },
        {
          href: r('/lt/visitors'),
          label: 'Visitors',
          icon: 'handshake',
          badge: counts.visitors,
          need: 'enquiry.visitor.manage',
        },
      ]),
    },
    {
      title: 'Chapter',
      items: pick([
        { href: r('/lt/teams'), label: 'Teams', icon: 'award', need: 'team.manage' },
        { href: r('/lt/terms'), label: 'LT terms', icon: 'star', need: 'lt_term.manage' },
        { href: r('/lt/categories'), label: 'Categories', icon: 'grid', need: 'member.create' },
        { href: r('/lt/chapter'), label: 'Home page', icon: 'home', need: 'chapter_home.edit' },
        { href: r('/lt/announcements'), label: 'Announcements', icon: 'bell', need: 'announcement.send' },
      ]),
    },
    {
      title: 'Reports',
      items: pick([
        { href: r('/lt/analytics'), label: 'Analytics', icon: 'chart', need: 'analytics.chapter' },
        { href: r('/lt/audit'), label: 'Activity log', icon: 'list', need: 'audit.view' },
      ]),
    },
  ].filter((g) => g.items.length);
}

export function navFor(actor: Actor, { can = new Set(), counts = {} }: Opts = {}): Nav {
  if (actor.isSuperAdmin) {
    const all = new Set(NAV_PERMISSIONS); // the Super Admin may open every chapter page
    return {
      tabs: [
        { href: r('/admin'), label: 'Dashboard', icon: 'home', exact: true },
        { href: r('/lt/members'), label: 'Members', icon: 'users' },
        { href: r('/lt/approvals'), label: 'Approvals', icon: 'check', badge: counts.approvals },
        { href: r('/admin/settings'), label: 'Settings', icon: 'settings' },
        { href: r('/lt/more'), label: 'More', icon: 'more', fallback: true },
      ],
      groups: [
        {
          title: 'Overview',
          items: [
            { href: r('/admin'), label: 'Dashboard', icon: 'home', exact: true },
            { href: r('/lt'), label: 'Chapter overview', icon: 'target', exact: true },
          ],
        },
        ...chapterGroups(all, counts),
        {
          title: 'Site',
          items: [
            { href: r('/admin/settings'), label: 'Settings', icon: 'settings' },
            { href: r('/admin/settings/emails'), label: 'Email templates', icon: 'mail' },
          ],
        },
        {
          title: 'Account',
          items: [{ href: r('/admin/profile'), label: 'Profile', icon: 'user' }, VIEW_SITE],
        },
      ],
    };
  }
  const own: AppTab[] = [
    { href: r('/app'), label: 'Home', icon: 'home', exact: true },
    { href: r('/app/page'), label: 'My Page', icon: 'edit' },
    { href: r('/app/enquiries'), label: 'Enquiries', icon: 'inbox', badge: counts.enquiries },
    { href: r('/app/insights'), label: 'Insights', icon: 'chart' },
    { href: r('/app/profile'), label: 'Profile', icon: 'user' },
  ];
  if (!actor.ltRoles.length) return { tabs: own, groups: [{ items: [...own, VIEW_SITE] }] };
  // LT members: their own page tools, then every chapter area they may open. Phones keep 6 tabs (A1).
  const chapterTab: AppTab = { href: r('/lt'), label: 'Chapter', icon: 'users' };
  return {
    tabs: [...own.slice(0, 4), chapterTab, own[4] as AppTab],
    groups: [
      { title: 'My page', items: own },
      {
        title: 'Overview',
        items: [{ href: r('/lt'), label: 'Chapter overview', icon: 'target', exact: true }],
      },
      ...chapterGroups(can, counts),
      { items: [VIEW_SITE] },
    ],
  };
}

/** "Good morning" in the chapter's time zone. */
export function greeting(now = new Date(), tz = 'Asia/Kolkata') {
  const h = Number(
    new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hour12: false, timeZone: tz }).format(now),
  );
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}
