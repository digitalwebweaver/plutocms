/** vCard 3.0 (FR-SITE-005), the version iOS and Android contacts import most reliably. */

const esc = (s: string) =>
  s
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/([,;])/g, '\\$1');

/** Lines longer than 75 octets are folded with CRLF + space (RFC 2426). */
function fold(line: string) {
  const out: string[] = [];
  let rest = line;
  while (Buffer.byteLength(rest) > 75) {
    let cut = 75;
    while (Buffer.byteLength(rest.slice(0, cut)) > 75) cut--;
    out.push(rest.slice(0, cut));
    rest = ` ${rest.slice(cut)}`;
  }
  out.push(rest);
  return out.join('\r\n');
}

export type VCardInput = {
  name: string;
  org: string;
  title?: string | null;
  phones: { number: string; label?: string | null }[];
  email?: string | null;
  url?: string | null;
  address?: {
    line1?: string | null;
    line2?: string | null;
    area?: string | null;
    city?: string | null;
    state?: string | null;
    pincode?: string | null;
  } | null;
  note?: string | null;
  photoJpegBase64?: string | null;
};

export function buildVCard(v: VCardInput) {
  const parts = v.name.trim().split(/\s+/);
  const family = parts.length > 1 ? (parts.at(-1) ?? '') : '';
  const given = parts.length > 1 ? parts.slice(0, -1).join(' ') : (parts[0] ?? '');
  const lines = [
    'BEGIN:VCARD',
    'VERSION:3.0',
    `N:${esc(family)};${esc(given)};;;`,
    `FN:${esc(v.name)}`,
    `ORG:${esc(v.org)}`,
    v.title ? `TITLE:${esc(v.title)}` : '',
    ...v.phones.map((p, i) => `TEL;TYPE=${i === 0 ? 'CELL,VOICE,pref' : 'WORK,VOICE'}:${p.number}`),
    v.email ? `EMAIL;TYPE=INTERNET,WORK:${v.email}` : '',
    v.url ? `URL:${v.url}` : '',
    v.address?.line1
      ? `ADR;TYPE=WORK:;${esc([v.address.line2, v.address.area].filter(Boolean).join(', '))};${esc(v.address.line1)};${esc(v.address.city ?? '')};${esc(v.address.state ?? '')};${esc(v.address.pincode ?? '')};India`
      : '',
    v.note ? `NOTE:${esc(v.note)}` : '',
    v.photoJpegBase64 ? `PHOTO;ENCODING=b;TYPE=JPEG:${v.photoJpegBase64}` : '',
    'END:VCARD',
  ].filter(Boolean);
  return `${lines.map(fold).join('\r\n')}\r\n`;
}
