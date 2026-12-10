import { NextResponse, type NextRequest } from 'next/server';
import { getRedis, maintenanceKey } from '@/lib/redis';

/**
 * Security headers on every response (NFR-SEC-009, plan/05).
 *
 * CSP: per-request nonces need per-request HTML, so they're used where pages are always dynamic
 * (auth, member app, LT, admin). Public pages are static/ISR and CDN-cached (plan/06): a cached page
 * can't carry a fresh nonce, so they allow Next's inline bootstrap scripts but keep every other
 * restriction. Logged as decision D6 in dev/CURRENT-STATUS.md.
 */
const DYNAMIC_PREFIXES = [
  '/app',
  '/lt',
  '/admin',
  '/login',
  '/invite',
  '/forgot-password',
  '/reset-password',
  '/dev',
  '/preview',
  '/consent',
];
/** The draft preview is shown in an iframe on our own editor screens. */
const FRAMEABLE = '/preview/';
const dev = process.env.NODE_ENV !== 'production';
/**
 * HTTPS-only rules (upgrade-insecure-requests, HSTS) only when the site address is HTTPS. A plain-HTTP test
 * server opened by IP from a phone would otherwise have every CSS/JS request upgraded to https and fail
 * (browsers exempt only localhost).
 */
const https = !dev && (process.env.BETTER_AUTH_URL ?? '').startsWith('https://');

function csp(nonce: string | null, frameable = false) {
  const script = nonce ? `'self' 'nonce-${nonce}' 'strict-dynamic'` : `'self' 'unsafe-inline'`;
  return [
    `default-src 'self'`,
    `script-src ${script}${dev ? ` 'unsafe-eval'` : ''}`,
    `style-src 'self' 'unsafe-inline'`,
    `img-src 'self' data: blob: https:`,
    `font-src 'self'`,
    `connect-src 'self'${dev ? ' ws:' : ''}`,
    // With 'strict-dynamic' a service worker would fall back to script-src and be blocked.
    `worker-src 'self'`,
    `manifest-src 'self'`,
    // 'self': the editor shows the draft preview (/preview/…) in an iframe.
    `frame-src 'self' https://www.youtube-nocookie.com https://www.google.com`,
    `frame-ancestors ${frameable ? "'self'" : "'none'"}`,
    `base-uri 'self'`,
    `form-action 'self'`,
    `object-src 'none'`,
    ...(https ? ['upgrade-insecure-requests'] : []),
  ].join('; ');
}

/**
 * Maintenance mode (FR-SET-011): the settings service keeps the message in Redis while it's on. Read at
 * most every 5 s per server process; if Redis is unreachable the site stays open.
 */
let maintenance: { message: string | null; at: number } = { message: null, at: 0 };
async function maintenanceMessage() {
  if (Date.now() - maintenance.at < 5_000) return maintenance.message;
  let message: string | null = null;
  try {
    const r = getRedis();
    if (r.status === 'ready')
      message =
        (await Promise.race([
          r.get(maintenanceKey()),
          new Promise<null>((res) => setTimeout(() => res(null), 200)),
        ])) ?? null;
  } catch {
    message = null;
  }
  maintenance = { message, at: Date.now() };
  return message;
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
function maintenancePage(message: string) {
  const body = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>Back soon · LVB Pluto</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;padding:24px;background:#062A3F;color:#fff;font:16px/1.6 system-ui,-apple-system,'Segoe UI',sans-serif;text-align:center}main{max-width:440px}h1{margin:0 0 10px;font-size:28px;letter-spacing:-.02em}p{margin:0;color:#CFE0EA}b{color:#E3A33B}</style></head><body><main><p><b>LVB Pluto</b></p><h1>We’ll be back soon</h1><p>${esc(message.trim() || 'We’re making a few improvements. Please check back shortly.')}</p></main></body></html>`;
  return new NextResponse(body, {
    status: 503,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Retry-After': '3600',
      'Cache-Control': 'no-store',
    },
  });
}

export async function middleware(request: NextRequest) {
  const path = request.nextUrl.pathname;
  const dynamic = DYNAMIC_PREFIXES.some((p) => path === p || path.startsWith(`${p}/`));
  // Public pages only: login, the apps and the API keep working so the Super Admin can switch it off.
  if (!dynamic && !path.startsWith('/api/')) {
    const message = await maintenanceMessage();
    if (message !== null) return maintenancePage(message);
  }
  const nonce = dynamic ? btoa(crypto.randomUUID()) : null;
  const frameable = path.startsWith(FRAMEABLE);
  const policy = csp(nonce, frameable);

  // Next.js reads the nonce from the request CSP header and applies it to its own scripts.
  const requestHeaders = new Headers(request.headers);
  // Lets server code know the current path (login redirect ?next=…).
  requestHeaders.set('x-pathname', path + request.nextUrl.search);
  if (nonce) {
    requestHeaders.set('x-nonce', nonce);
    requestHeaders.set('Content-Security-Policy', policy);
  }

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  const h = response.headers;
  h.set('Content-Security-Policy', policy);
  h.set('X-Content-Type-Options', 'nosniff');
  h.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  h.set('Permissions-Policy', 'camera=(self), microphone=(), geolocation=(), payment=(), usb=()');
  h.set('X-Frame-Options', frameable ? 'SAMEORIGIN' : 'DENY');
  if (https) h.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  return response;
}

export const config = {
  // Node.js runtime: maintenance mode reads Redis (ioredis needs Node APIs).
  runtime: 'nodejs',
  // Skip static assets and image optimisation; everything else gets headers.
  // /media sets its own headers (PDFs get a sandbox CSP).
  matcher: [{ source: '/((?!_next/static|_next/image|brand/|media/|favicon.ico).*)' }],
};
