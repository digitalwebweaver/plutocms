/**
 * Honeypot (FR-AUTH-013, FR-NOTIF-001): a field people never see or fill. Bots that fill every
 * input get a normal-looking success response and nothing happens.
 */
export const HONEYPOT_FIELD = 'website';

export function isHoneypotFilled(formData: FormData) {
  return String(formData.get(HONEYPOT_FIELD) ?? '').trim() !== '';
}
