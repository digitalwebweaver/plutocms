import { createHash } from 'node:crypto';

/**
 * Device description and fingerprint for session lists and new-device alerts (FR-AUTH-010/011).
 * Fingerprint = browser + OS + network (/24 for IPv4, /64 for IPv6), hashed: no raw IP is kept for it.
 */
export function describeDevice(userAgent: string | null | undefined) {
  const ua = userAgent ?? '';
  const browser = /Edg\//.test(ua)
    ? 'Edge'
    : /OPR\/|Opera/.test(ua)
      ? 'Opera'
      : /SamsungBrowser/.test(ua)
        ? 'Samsung Internet'
        : /Firefox\//.test(ua)
          ? 'Firefox'
          : /Chrome\//.test(ua)
            ? 'Chrome'
            : /Safari\//.test(ua)
              ? 'Safari'
              : 'Browser';
  const os = /Android/.test(ua)
    ? 'Android'
    : /iPhone|iPad|iPod/.test(ua)
      ? 'iOS'
      : /Windows/.test(ua)
        ? 'Windows'
        : /Mac OS X|Macintosh/.test(ua)
          ? 'macOS'
          : /Linux/.test(ua)
            ? 'Linux'
            : 'unknown system';
  return `${browser} on ${os}`;
}

/** "203.0.113.x" / "2001:db8:85a3:8d3:…": enough to recognise a network, not a person. */
export function maskIp(ip: string | null | undefined) {
  if (!ip) return 'unknown';
  if (ip.includes(':')) return `${ip.split(':').slice(0, 4).join(':')}:…`;
  const parts = ip.split('.');
  return parts.length === 4 ? `${parts.slice(0, 3).join('.')}.x` : ip;
}

export function deviceHash(userAgent: string | null | undefined, ip: string | null | undefined) {
  return createHash('sha256')
    .update(`${describeDevice(userAgent)}|${maskIp(ip)}`)
    .digest('hex')
    .slice(0, 32);
}
