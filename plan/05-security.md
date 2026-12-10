# 05 — Security

Implements NFR-SEC-001–011 and the security parts of FR-AUTH, FR-NOTIF-001 and FR-SET-010.

| Area | Control | Where |
|---|---|---|
| Transport | HTTPS + HSTS via Cloudflare (Full strict); origin only accepts Cloudflare IPs | Cloudflare, VPS firewall |
| Headers | CSP with per-request nonces on dynamic routes (`/app`, `/lt`, `/admin`, auth); public static/ISR pages use the same policy with `'unsafe-inline'` scripts instead of a nonce, since cached HTML can't carry one (decision D6) (`script-src 'self' 'nonce-…' 'strict-dynamic'`), `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, `frame-ancestors 'none'` | `src/middleware.ts`, `next.config.ts` |
| AuthN | Better Auth, Argon2id, 2FA for LT/Admin, lockout, rate limits (no third-party CAPTCHA) | `src/server/auth` |
| AuthZ | `requirePermission()` in every action/handler/loader; ownership checks; no client-trusted IDs | `src/server/rbac` |
| Input | Zod schemas per action; length limits; phone/email/URL validation | `src/server/actions/*` |
| Injection | Drizzle query builder only; raw SQL only via `sql` tagged template with parameters | `src/db` |
| XSS | React escaping; rich text sanitised server-side with DOMPurify (jsdom) allow-list; links get `rel="nofollow noopener noreferrer"` | `src/lib/sanitize.ts` |
| CSRF | Server Actions origin check; mutating Route Handlers verify `Origin`; SameSite cookies | built-in + `src/lib/origin.ts` |
| Uploads | Signed upload URLs to a private R2 prefix → worker validates magic bytes, re-encodes with `sharp`, strips EXIF, moves to public prefix on publish; PDFs scanned with ClamAV | `src/jobs/processors/media.ts` |
| Rate limits | Redis sliding window on auth, enquiry, OTP, slug check | `src/lib/rate-limit.ts` |
| Privacy | Public queries use explicit column allow-lists; membership dates never selected | `src/server/services/public-profile.ts` |
| Secrets | `src/lib/env.ts` validates env with Zod at boot; secrets in Coolify; gitleaks in CI | CI |
| Dependencies | `pnpm audit --prod` in CI (fail on high), Renovate weekly | CI |
| Audit | All mutations through services emit audit events | `src/server/services/audit.ts` |
| Backups | Daily encrypted dumps to R2 backups bucket, 30-day retention | worker job |

## Security test checklist (run in Phase 7A, partially in each phase)

Signed off in 7A (2026-12-10). Each line names the tests that prove it.

- [x] Member A cannot read or edit Member B's profile, enquiries, insights or dates: `page-editor` (A saving B → 403), `publishing`, `enquiries`, `insights`, `membership`, `page-sections`, `media` (drafts), `member-data` (export).
- [x] Public page HTML and JSON-LD contain no membership dates or hidden contacts: smoke `public-page` (private fields never in the HTML) and `seo` (JSON-LD without private fields).
- [x] XSS payloads render inert: React escapes all text; rich text is sanitised before it is stored (`page-editor`: `<script>` in About stripped); JSON-LD escapes `<` (`jsonForScript`, unit `jsonld`).
- [x] Disguised uploads rejected: unit `media` and integration `media` (a .jpg that is HTML or SVG → "Unsupported file", nothing stored).
- [x] Lockout and rate limits trigger at the thresholds: smoke `two-factor` (5 wrong passwords → locked), integration `two-factor` (2FA lockout, code-request limit), directory search and enquiry limits. Email OTP login was removed (D81).
- [x] A suspended user's existing session is rejected on the next request: smoke `security` and integration `members` (sessions revoked on suspend).
- [x] `pnpm audit --prod`: no high or critical issues. One moderate esbuild advisory is reachable only through drizzle-kit (a dev tool, D93).
