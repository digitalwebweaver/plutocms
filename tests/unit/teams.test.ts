import { describe, expect, it } from 'vitest';
import { termRange } from '../../src/lib/format';
import { termsFor } from '../../src/server/services/teams';

describe('termsFor (default team terms)', () => {
  it('6-month terms: Jan–Jun and Jul–Dec', () => {
    expect(termsFor('2026-12-08', 6)).toEqual({
      current: { startsOn: '2026-07-01', endsOn: '2026-12-31' },
      next: { startsOn: '2027-01-01', endsOn: '2027-06-30' },
    });
    expect(termsFor('2027-03-15', 6).next).toEqual({ startsOn: '2027-07-01', endsOn: '2027-12-31' });
  });

  it('12-month and 3-month terms', () => {
    expect(termsFor('2027-05-01', 12).current).toEqual({ startsOn: '2027-01-01', endsOn: '2027-12-31' });
    expect(termsFor('2027-11-30', 3).next).toEqual({ startsOn: '2028-01-01', endsOn: '2028-03-31' });
  });

  it('badge range text', () => {
    expect(termRange('2027-01-01', '2027-06-30')).toBe('Jan–Jun 2027');
  });
});
