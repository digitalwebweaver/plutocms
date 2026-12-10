import { describe, expect, it } from 'vitest';
import { addDays, daysBetween, formatDate, formatPhone, normalizePhone, todayIn } from '@/lib/format';

describe('dates in Asia/Kolkata', () => {
  it('uses the IST calendar day, not UTC', () => {
    // 20:00 UTC on 31 Dec is already 1 Jan in India (UTC+5:30)
    expect(todayIn('Asia/Kolkata', new Date('2026-12-31T20:00:00Z'))).toBe('2027-01-01');
    expect(todayIn('UTC', new Date('2026-12-31T20:00:00Z'))).toBe('2026-12-31');
  });

  it('adds days across months and years', () => {
    expect(addDays('2026-12-25', 10)).toBe('2027-01-04');
    expect(addDays('2027-03-01', -1)).toBe('2027-02-28');
  });

  it('counts days left, negative once past', () => {
    expect(daysBetween('2026-12-08', '2027-01-07')).toBe(30);
    expect(daysBetween('2026-12-08', '2026-12-07')).toBe(-1);
  });

  it('formats dates for display', () => {
    expect(formatDate('2027-01-12')).toBe('12 Jan 2027');
  });

  it('rejects invalid dates', () => {
    expect(() => addDays('not-a-date', 1)).toThrow(RangeError);
  });
});

describe('phone numbers', () => {
  it.each([
    ['96245 97597', '+919624597597'],
    ['+91 96245-97597', '+919624597597'],
    ['09624597597', '+919624597597'],
    ['0091 9624597597', '+919624597597'],
    ['+44 20 7946 0958', '+442079460958'],
  ])('normalises %s', (input, expected) => {
    expect(normalizePhone(input)).toBe(expected);
  });

  it.each(['12345', '+91 12345 67890', 'abc'])('rejects %s', (input) => {
    expect(normalizePhone(input)).toBeNull();
  });

  it('formats Indian mobiles for display', () => {
    expect(formatPhone('+919624597597')).toBe('+91 96245 97597');
    expect(formatPhone('+442079460958')).toBe('+442079460958');
  });
});
