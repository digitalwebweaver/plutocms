# 13 — Non-Functional Requirements

## Performance (priority requirement: good SEO and fast loading)

| ID | Requirement |
|---|---|
| NFR-PERF-001 | Public member pages load in under 1 second on 4G for a returning CDN-cached request (measured: TTFB < 200 ms from India via Cloudflare). |
| NFR-PERF-002 | Core Web Vitals on mobile (field and lab): LCP < 2.5 s, CLS < 0.1, INP < 200 ms. |
| NFR-PERF-003 | Lighthouse mobile scores on member page, directory and home: Performance ≥ 90, SEO = 100, Accessibility ≥ 95, Best Practices ≥ 95; enforced by Lighthouse CI on pull requests. |
| NFR-PERF-004 | Public member page JavaScript ≤ 70 KB gzipped (islands only); no app/editor code on public pages. |
| NFR-PERF-005 | Images served as WebP/AVIF via `next/image`, responsive `sizes`, lazy-loaded below the fold; cover image `priority`. |
| NFR-PERF-006 | Fonts self-hosted via `next/font` with `display: swap`; no layout shift from fonts. |
| NFR-PERF-007 | App screens (logged in) interactive in < 2.5 s on a mid-range Android over 4G. |

## Security

| ID | Requirement |
|---|---|
| NFR-SEC-001 | HTTPS everywhere with HSTS (max-age ≥ 1 year); TLS via Cloudflare. |
| NFR-SEC-002 | Server-side authorisation on every Server Action, Route Handler and protected page via a central `requirePermission()` helper; no reliance on hidden UI. IDOR prevented by always scoping by the session's permissions. |
| NFR-SEC-003 | All input validated with Zod on the server; DB access only via Drizzle query builder or parameterised SQL. |
| NFR-SEC-004 | XSS: React escaping by default; rich text sanitised with DOMPurify (server-side) using an allow-list; strict Content Security Policy with nonces. |
| NFR-SEC-005 | CSRF: Server Actions' built-in origin checks plus SameSite cookies; Route Handlers that mutate state verify origin. |
| NFR-SEC-006 | Uploads: MIME sniffing + extension allow-list (JPEG, PNG, WebP, HEIC → re-encoded; PDF), max 10 MB images / 20 MB PDFs, images re-encoded and EXIF stripped, PDFs scanned (ClamAV), stored in R2 under random keys, drafts private. |
| NFR-SEC-007 | Secrets only in environment variables (Coolify secrets); `.env*` never committed; secret scanning in CI. |
| NFR-SEC-008 | Rate limiting (Redis), lockout and honeypots per FR-AUTH-012/013 and FR-NOTIF-001; server firewall (only 80/443/SSH open) and reverse-proxy request limits on the VPS. No third-party CAPTCHA. |
| NFR-SEC-009 | Security headers: CSP, X-Content-Type-Options, Referrer-Policy strict-origin-when-cross-origin, Permissions-Policy, frame-ancestors none (except where embedding is needed). |
| NFR-SEC-010 | Dependency hygiene: `pnpm audit` and Dependabot/Renovate; no high/critical vulnerabilities at release. |
| NFR-SEC-011 | Audit log for all security-relevant and data-changing actions (FR-LT-010). |
| NFR-SEC-012 | Anti-scraping: member emails shown click-to-reveal (FR-SITE-016); phone via tap-to-call; Cloudflare bot rules and per-IP rate limits on directory and search requests, without blocking verified search and AI crawlers. |

## Scalability and availability

| ID | Requirement |
|---|---|
| NFR-SCAL-001 | Designed for one chapter (~30 members) now; data model carries `chapter_id` on all chapter-scoped tables so multiple chapters can be added later without restructuring. |
| NFR-SCAL-002 | Public pages are static/ISR and CDN-cached, so traffic spikes from social shares don't load the database. |
| NFR-AVAIL-001 | Target uptime 99.5% monthly; uptime monitor with alerts to Super Admin. |
| NFR-AVAIL-002 | Daily automated backups of MySQL and an R2 media inventory, retained 30 days, stored off-server; restore tested before launch and quarterly. |
| NFR-AVAIL-003 | Zero-downtime deploys via Coolify (health check before switching). |

## Accessibility

| ID | Requirement |
|---|---|
| NFR-A11Y-001 | WCAG 2.1 AA on all public pages and app screens: contrast, keyboard navigation, visible focus, labels on all inputs, alt text, `prefers-reduced-motion` respected. |
| NFR-A11Y-002 | Touch targets ≥ 44×44 px; inputs ≥ 16px font. |

## Internationalisation

| ID | Requirement |
|---|---|
| NFR-I18N-001 | UTF-8 (`utf8mb4`) end to end so Gujarati, Hindi and emoji content saves and renders correctly. |
| NFR-I18N-002 | Dates and times in Asia/Kolkata (configurable), Indian phone formats (+91) with international numbers allowed. |
| NFR-I18N-003 | UI strings kept in one place (English) so translation can be added later; multilingual member sections are out of scope now. |

## Compliance and privacy

| ID | Requirement |
|---|---|
| NFR-COMP-001 | India DPDP Act 2023: consent recorded at onboarding (what is public, what is stored); privacy notice linked from all forms. |
| NFR-COMP-002 | Members can download their data (JSON + media links) and request deletion; deletion anonymises personal data while keeping audit integrity. |
| NFR-COMP-003 | Enquiry form shows a short notice that details go to the member; enquiry data retained for 2 years by default. |

## Browser and device support

| ID | Requirement |
|---|---|
| NFR-DEV-001 | Latest two versions of Chrome, Safari (iOS and macOS), Edge, Firefox, Samsung Internet; Android 9+ and iOS 15+. |
| NFR-DEV-002 | Layouts verified at 360, 390, 768, 1024, 1280 and 1440 px widths. |
| NFR-DEV-003 | PWA install supported on Android Chrome and iOS Safari (Add to Home Screen). |

## Open questions / to clarify

- Uptime target and backup retention were not explicitly specified; the values above are proposed defaults for owner confirmation.
