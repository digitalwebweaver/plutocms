/**
 * 1C acceptance: every permission key × role matches requirements/14 (ROLE-001…006).
 * The expected table is transcribed by hand from the requirements, independently of
 * src/server/rbac/permissions.ts, so a mistake in either shows up here.
 */
import { describe, expect, it } from 'vitest';
import type { Actor } from '@/server/auth/actor';
import { can, PERMISSIONS, type Permission } from '@/server/rbac/permissions';

type Col = 'super_admin' | 'president' | 'vp' | 'secretary' | 'treasurer' | 'member' | 'guest';
const COLS: Col[] = ['super_admin', 'president', 'vp', 'secretary', 'treasurer', 'member', 'guest'];

// 1 = allowed, 0 = not allowed. Columns: SA, Pres, VP, Sec, Treas, Member, Guest
const EXPECTED: Record<Permission, string> = {
  'profile.edit.own': '1111110',
  'profile.edit.any': '1111100',
  'member.create': '1111100',
  'member.import': '1111100',
  'member.status': '1111100',
  'member.password_reset': '1111100',
  'approval.act': '1111100',
  'membership.manage': '1111100',
  'membership.view.own': '1111110',
  'team.manage': '1111100',
  'chapter_home.edit': '1111100', // VP/Sec/Treas "per setting"; default setting = all LT
  'enquiry.visitor.manage': '1111100',
  'enquiry.member.own': '1111110',
  'enquiry.member.any': '1111100',
  'announcement.send': '1111100',
  'analytics.chapter': '1111100',
  'analytics.own': '1111110',
  'lt_term.manage': '1100000',
  'audit.view': '1111100', // VP/Sec/Treas read-only
  'audit.view.own': '1111110',
  'audit.export': '1100000',
  'data.export.any': '1100000',
  'data.export.own': '1111110',
  'settings.manage': '1000000',
  'system.backup': '1000000',
  'system.maintenance': '1000000',
};

const base: Actor = {
  userId: 'u1',
  chapterId: 1,
  name: 'T',
  email: 't@test.local',
  isSuperAdmin: false,
  ltRoles: [],
  memberId: 7,
  businessName: 'Biz',
  twoFactorEnabled: true,
  mfaSetupRequired: false,
  consentRequired: false,
};
const ACTORS: Record<Col, Actor | null> = {
  super_admin: { ...base, isSuperAdmin: true, memberId: null },
  president: { ...base, ltRoles: ['president'] },
  vp: { ...base, ltRoles: ['vice_president'] },
  secretary: { ...base, ltRoles: ['secretary'] },
  treasurer: { ...base, ltRoles: ['treasurer'] },
  member: base,
  guest: null,
};

describe('permission matrix (requirements/14)', () => {
  it('covers every permission key', () => {
    expect(Object.keys(EXPECTED).sort()).toEqual([...PERMISSIONS].sort());
  });

  for (const key of PERMISSIONS) {
    for (const [i, col] of COLS.entries()) {
      const allowed = EXPECTED[key][i] === '1';
      it(`${key} × ${col} → ${allowed ? 'allow' : 'deny'}`, () => {
        expect(can(ACTORS[col], key)).toBe(allowed);
      });
    }
  }
});

describe('setting-dependent and ownership rules', () => {
  it('chapter_home.edit follows the setting (FR-SET-009): President only → VP denied', () => {
    const ctx = { chapterHomeEditors: ['president'] as const };
    expect(can(ACTORS.president, 'chapter_home.edit', undefined, ctx)).toBe(true);
    expect(can(ACTORS.vp, 'chapter_home.edit', undefined, ctx)).toBe(false);
    expect(can(ACTORS.super_admin, 'chapter_home.edit', undefined, ctx)).toBe(true);
  });

  it('*.own keys only reach the actor’s own resource (IDOR)', () => {
    expect(can(ACTORS.member, 'profile.edit.own', { memberId: 7 })).toBe(true);
    expect(can(ACTORS.member, 'profile.edit.own', { memberId: 8 })).toBe(false);
    expect(can(ACTORS.member, 'enquiry.member.own', { memberId: 8 })).toBe(false);
    expect(can(ACTORS.member, 'membership.view.own', { memberId: 8 })).toBe(false);
  });

  it('LT reach anyone’s resource through the wider key', () => {
    expect(can(ACTORS.secretary, 'profile.edit.own', { memberId: 99 })).toBe(true);
    expect(can(ACTORS.treasurer, 'membership.view.own', { memberId: 99 })).toBe(true);
  });

  it('a combined Secretary-Treasurer gets the union of both roles (Q9)', () => {
    const both: Actor = { ...base, ltRoles: ['secretary', 'treasurer'] };
    expect(can(both, 'membership.manage')).toBe(true);
    expect(can(both, 'lt_term.manage')).toBe(false);
  });

  it('chapter team positions grant nothing: a plain member stays a member (FR-TEAM-011)', () => {
    expect(can(ACTORS.member, 'enquiry.visitor.manage')).toBe(false);
  });
});
