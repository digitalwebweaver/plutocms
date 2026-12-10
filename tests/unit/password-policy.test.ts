import { describe, expect, it } from 'vitest';
import { checkPasswordPolicy, PASSWORD_TOO_COMMON } from '@/server/auth/password-policy';

describe('password policy (FR-AUTH-005)', () => {
  it('requires the configured minimum length', () => {
    expect(checkPasswordPolicy('short-pw1')).toBe('Use at least 10 characters.');
    expect(checkPasswordPolicy('sixteen-chars-ok', { minLength: 16 })).toBeNull();
    expect(checkPasswordPolicy('fifteen-chars-x', { minLength: 16 })).toBe('Use at least 16 characters.');
  });

  it.each([
    'Password@123',
    'password1234',
    'Qwertyuiop',
    '1234567890',
    'iloveyou123',
    'LVBPluto123',
    'aaaaaaaaaaaa',
    'abababababab',
    'abcdefghijk',
  ])('rejects common or guessable %j', (pw) => {
    expect(checkPasswordPolicy(pw)).toBe(PASSWORD_TOO_COMMON);
  });

  it('rejects passwords built from the email address', () => {
    expect(checkPasswordPolicy('suhani.nayak1', { email: 'suhani.nayak@luxor.in' })).toMatch(/email/);
  });

  it.each(['mango river cycle tea', 'Vadodara-Tea-Stall-42', 'correct horse battery'])('accepts %j', (pw) => {
    expect(checkPasswordPolicy(pw, { email: 'someone@example.com' })).toBeNull();
  });
});
