/**
 * Password rules (FR-AUTH-005): minimum length from settings (default 10) and a common-password check.
 * Length beats complexity rules, so there are no "must contain a symbol" rules.
 */

// Frequently used passwords of 8+ characters, compared after lowercasing and removing symbols,
// so "Password@123" and "password123" both match. Extend as needed.
const COMMON = new Set(
  `password password1 password12 password123 password1234 passw0rd p4ssw0rd passwordpassword
  1234567890 12345678901 123456789 12345678 0987654321 1234512345 1122334455 1234567891 9876543210
  qwertyuiop qwertyuiop1 qwerty123 qwerty1234 qwertyuiop123 asdfghjkl asdfghjkl1 zxcvbnm123 1qaz2wsx 1qaz2wsx3edc
  qazwsxedc qazwsxedcrfv iloveyou iloveyou1 iloveyou12 iloveyou123 iloveindia india123 india1234 indian123
  welcome welcome1 welcome123 welcome1234 letmein123 admin123 admin1234 administrator superman123 batman123
  princess123 sunshine123 football123 cricket123 sachin123 dhoni007 virat123 bharat123 hindustan
  abc123456 abcd12345 abcdefgh abcdefghij abcdefgh123 changeme changeme123 secret123 trustno1 baseball123
  monkey123 dragon123 master123 shadow123 michael123 jennifer123 computer123 internet123 whatever123
  lovely123 krishna123 ganesh123 jaishreeram jaimatadi omsairam saibaba123 shivshankar mahadev123
  vadodara123 baroda123 gujarat123 ahmedabad123 mumbai123 surat123 delhi1234 lvbpluto lvbpluto123 lvbindia
  business123 company123 office123 member123 meeting123 network123 summer2024 summer2025 summer2026
  winter2025 winter2026 diwali2025 diwali2026 newyear2026 july2026 august2026 test12345 testing123
  11111111 111111111 1111111111 00000000 0000000000 88888888 12121212 123123123 147258369 159753456`.split(
    /\s+/,
  ),
);

const SEQUENCES = [
  '0123456789',
  '9876543210',
  'abcdefghijklmnopqrstuvwxyz',
  'qwertyuiop',
  'asdfghjkl',
  'zxcvbnm',
];

export const PASSWORD_TOO_COMMON =
  'This password is too easy to guess. Try a longer phrase, like three or four unrelated words.';

export function checkPasswordPolicy(
  password: string,
  { minLength = 10, email }: { minLength?: number; email?: string } = {},
): string | null {
  if (password.length < minLength) return `Use at least ${minLength} characters.`;
  if (password.length > 256) return 'Use 256 characters or fewer.';
  const plain = password.toLowerCase().replace(/[^a-z0-9]/g, '');
  if (COMMON.has(plain)) return PASSWORD_TOO_COMMON;
  if (/^(.)\1+$/.test(plain) || /^(..)\1+$/.test(plain)) return PASSWORD_TOO_COMMON; // aaaa…, abab…
  if (plain.length >= 6 && SEQUENCES.some((s) => s.includes(plain))) return PASSWORD_TOO_COMMON;
  const local = email
    ?.split('@')[0]
    ?.toLowerCase()
    .replace(/[^a-z0-9]/g, '');
  if (local && local.length >= 4 && plain.includes(local) && plain.length - local.length < 6) {
    return 'Don’t base your password on your email address.';
  }
  return null;
}
