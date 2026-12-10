/**
 * Date and phone helpers (NFR-I18N-002). Dates are 'YYYY-MM-DD' strings computed in the chapter's
 * time zone (default Asia/Kolkata), so "today" and "days left" never depend on the server's clock zone.
 */
export const DEFAULT_TZ = 'Asia/Kolkata';

/** Today's date in the given time zone as YYYY-MM-DD. */
export function todayIn(tz = DEFAULT_TZ, now = new Date()): string {
  // en-CA formats as YYYY-MM-DD
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

const toUtcMidnight = (date: string) => {
  const ms = Date.parse(`${date}T00:00:00Z`);
  if (Number.isNaN(ms)) throw new RangeError(`Invalid date: ${date}`);
  return ms;
};

/** Add (or subtract) whole days to a YYYY-MM-DD date. */
export function addDays(date: string, days: number): string {
  return new Date(toUtcMidnight(date) + days * 86_400_000).toISOString().slice(0, 10);
}

/** Whole days from `from` to `to` (negative if `to` is earlier). */
export function daysBetween(from: string, to: string): number {
  return Math.round((toUtcMidnight(to) - toUtcMidnight(from)) / 86_400_000);
}

/** "12 Jan 2027" for a YYYY-MM-DD date. */
export function formatDate(date: string): string {
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(toUtcMidnight(date));
}

/** "12 Jan 2027, 4:05 pm" for an instant, shown in the chapter time zone. */
export function formatDateTime(at: Date, tz = DEFAULT_TZ): string {
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: tz,
  }).format(at);
}

/**
 * Normalise a phone number to E.164 (+919624597597). Indian numbers may be typed with or without
 * +91 / 0; international numbers need their + prefix. Returns null if it can't be a valid number.
 */
export function normalizePhone(input: string, defaultCountry = '91'): string | null {
  const trimmed = input.trim();
  const digits = trimmed.replace(/\D/g, '');
  let e164: string;
  if (trimmed.startsWith('+')) e164 = digits;
  else if (trimmed.startsWith('00')) e164 = digits.slice(2);
  else if (digits.length === 11 && digits.startsWith('0')) e164 = defaultCountry + digits.slice(1);
  else if (digits.length === 10) e164 = defaultCountry + digits;
  else e164 = digits;
  if (e164.startsWith('91') && !/^91[6-9]\d{9}$/.test(e164)) return null;
  if (e164.length < 8 || e164.length > 15) return null;
  return `+${e164}`;
}

/** Display format: "+91 96245 97597" for Indian mobiles, unchanged otherwise. */
export function formatPhone(e164: string): string {
  const m = /^\+91(\d{5})(\d{5})$/.exec(e164);
  return m ? `+91 ${m[1]} ${m[2]}` : e164;
}

/** "Jan–Jun 2027" or "Jul 2026–Jun 2027". */
export function termRange(startsOn: string, endsOn: string) {
  const m = (d: string) =>
    new Intl.DateTimeFormat('en-IN', { month: 'short', timeZone: 'UTC' }).format(Date.parse(d));
  const [y1, y2] = [startsOn.slice(0, 4), endsOn.slice(0, 4)];
  return y1 === y2 ? `${m(startsOn)}–${m(endsOn)} ${y2}` : `${m(startsOn)} ${y1}–${m(endsOn)} ${y2}`;
}
