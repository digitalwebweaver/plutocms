import { describe, expect, it } from 'vitest';
import { tabsFor } from '@/components/app/nav';
import { canEnter, roleHome, roleLabel, type Actor } from '@/server/auth/actor';
import { safeNext } from '@/server/auth/redirect';

const base: Actor = {
  userId: 'u',
  chapterId: 1,
  name: 'Test',
  email: 't@test.local',
  isSuperAdmin: false,
  ltRoles: [],
  memberId: 1,
  businessName: 'Biz',
  twoFactorEnabled: true,
  mfaSetupRequired: false,
  consentRequired: false,
};
const member = base;
const president: Actor = { ...base, ltRoles: ['president'] };
const admin: Actor = { ...base, isSuperAdmin: true, memberId: null };

describe('role landing (FR-AUTH-008)', () => {
  it('sends each role to its dashboard', () => {
    expect(roleHome(admin)).toBe('/admin');
    expect(roleHome(president)).toBe('/lt');
    expect(roleHome(member)).toBe('/app');
  });

  it('labels roles, including a combined LT role', () => {
    expect(roleLabel({ ...base, ltRoles: ['secretary', 'treasurer'] })).toBe('Secretary · Treasurer');
    expect(roleLabel(member)).toBe('Member');
  });
});

describe('area access', () => {
  it.each([
    [member, { app: true, lt: false, admin: false }],
    [president, { app: true, lt: true, admin: false }],
    [admin, { app: false, lt: true, admin: true }],
  ] as const)('%#', (actor, expected) => {
    expect({
      app: canEnter(actor, 'app'),
      lt: canEnter(actor, 'lt'),
      admin: canEnter(actor, 'admin'),
    }).toEqual(expected);
  });
});

describe('safeNext (open-redirect safe deep links)', () => {
  it('honours a deep link the role may open', () => {
    expect(safeNext('/app/page?tab=hero', member)).toBe('/app/page?tab=hero');
    expect(safeNext('/lt/members', president)).toBe('/lt/members');
    expect(safeNext('/shah-interiors', member)).toBe('/shah-interiors');
  });

  it('falls back to the dashboard for areas the role cannot open', () => {
    expect(safeNext('/lt', member)).toBe('/app');
    expect(safeNext('/admin/settings', president)).toBe('/lt');
  });

  it.each(['//evil.com', '/\\evil.com', 'https://evil.com', 'javascript:alert(1)', '/login', '/a b', ''])(
    'rejects %j',
    (next) => {
      expect(safeNext(next, member)).toBe('/app');
    },
  );
});

describe('tabs (FR-APP-002)', () => {
  it('gives members 5 tabs and LT 6 (adds Chapter)', () => {
    expect(tabsFor(member).map((t) => t.label)).toEqual([
      'Home',
      'My Page',
      'Enquiries',
      'Insights',
      'Profile',
    ]);
    expect(tabsFor(president).map((t) => t.label)).toEqual([
      'Home',
      'My Page',
      'Enquiries',
      'Insights',
      'Chapter',
      'Profile',
    ]);
  });
});
