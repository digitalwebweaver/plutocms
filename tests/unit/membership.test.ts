import { describe, expect, it } from 'vitest';
import { addDays } from '../../src/lib/format';
import { membershipState } from '../../src/server/services/membership';

const today = '2026-12-08';
const state = (days: number | null, onHold = false) =>
  membershipState(days === null ? null : addDays(today, days), { today, expiringSoonDays: 30, onHold });

describe('membershipState (FR-MSHIP-003, fixed clock)', () => {
  it.each([
    [31, 'active'],
    [30, 'expiring_soon'],
    [20, 'expiring_soon'],
    [0, 'expiring_soon'],
    [-1, 'expired'],
    [-40, 'expired'],
  ])('expires in %i days → %s', (days, status) => {
    expect(state(days)).toEqual({ daysLeft: days, status });
  });

  it('on hold wins over dates; no expiry → null', () => {
    expect(state(-5, true)).toEqual({ daysLeft: -5, status: 'on_hold' });
    expect(state(null)).toBeNull();
  });

  it('follows the settings threshold', () => {
    expect(membershipState(addDays(today, 45), { today, expiringSoonDays: 60 })?.status).toBe(
      'expiring_soon',
    );
  });
});
