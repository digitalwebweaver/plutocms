# Phase 6 — Settings, SEO/AEO and Performance

## 6A — Super Admin settings

**Goal:** UI for every settings group; features already read settings from the seeded defaults.

**Deliverables:** `/admin` Super Admin dashboard (FR-SET-015); `/admin/settings/[group]` for General, Branding and themes, Member page display, Membership, Chapter teams, Notifications (template editor with preview and send-test), Roles and access, Approvals, Chapter home page, Security, Data and backups (export, maintenance mode), SEO and AEO; Zod schema per group; audit on change; "Restore defaults"; revalidation of affected pages.

**Implements:** FR-SET-001–015, FR-NOTIF-012.

**Key technical decisions:** settings cached in Redis with tag invalidation; maintenance mode enforced in middleware.

**Acceptance criteria:**
- Turning off "Show chapter role badges" → no badges on any member page after revalidation (E2E checks two pages).
- Changing reminder days to 15/3/0 → next `membership.daily` run uses them (fixed-clock test).
- Invalid value (gallery limit −1) → field error, nothing saved.
- Every change writes an `audit_logs` row with before/after.
- LT user → 403 on `/admin/settings/*`.
- `/admin` shows health `db: ok, redis: ok, worker: ok` and last backup time; stopping the worker shows `worker: down`.
- Maintenance mode on → public pages 503 with `Retry-After`; Super Admin can still log in.
- **Smoke:** `pnpm test:smoke` passes.

## 6B — Metadata and structured data

**Goal:** Complete SEO metadata and JSON-LD on all public pages.

**Deliverables:** title/description patterns from settings; summary block; `jsonld.ts` (LocalBusiness/subtype, Person + memberOf + roles, Service, FAQPage, BreadcrumbList, approved Review/AggregateRating; Organization + Event on home); last-updated date = `dateModified`; NAP consistency.

**Implements:** FR-SEO-002, FR-SEO-005, FR-SEO-006, FR-SEO-008, FR-SEO-009, FR-SEO-012, FR-SEO-015, FR-TEAM-009.

**Key technical decisions:** One `jsonld.ts` builder per page type reads only the public-profile service, so private fields can never leak into structured data.

**Acceptance criteria:**
- JSON-LD snapshot for a seeded member validates against `schema-dts` types and contains no private fields.
- Google Rich Results Test (code-snippet mode, pasting a seeded member page's HTML): valid LocalBusiness, FAQ, Breadcrumb, no errors. The live-URL test is repeated in 8C.
- Title ≤ 60 chars, description ≤ 160 chars (unit test of generator with long names).
- **Smoke:** `pnpm test:smoke` passes.

## 6C — Crawl files, revalidation, IndexNow

**Goal:** Search engines and AI crawlers always see the latest pages.

**Deliverables:** `sitemap.ts` (with images, lastmod), `robots.ts` (AI crawler rules from settings), `llms.txt` route; revalidation pipeline (tags + Cloudflare purge by URL + IndexNow ping) on publish, status change, slug change and settings change; 410 handling removes URLs from all lists.

**Implements:** FR-SEO-010, FR-SEO-011, FR-SEO-013, FR-SEO-014, FR-SEO-016.

**Key technical decisions:** Revalidation runs as a `revalidate` queue job (not inline) so publishing stays fast and Cloudflare purge or IndexNow failures retry without affecting the member.

**Acceptance criteria:**
- Publishing a member adds/updates their URL in `sitemap.xml` with new `lastmod` within 60 s.
- Suspending a member removes them from sitemap, directory and `llms.txt`.
- `robots.txt` disallows `/app`, `/lt`, `/admin`, `/api`; AI crawler block setting adds `Disallow` for GPTBot.
- IndexNow job sends changed URLs (mocked endpoint receives them).
- **Smoke:** `pnpm test:smoke` passes.

## 6D — Performance hardening

**Goal:** Meet every performance budget on real devices.

**Deliverables:** Lighthouse CI budgets enforced on `/`, `/members`, a member page; bundle analysis; Cloudflare cache rules for public paths; font and image audit; fixes for any regressions.

**Implements:** NFR-PERF-001–007, NFR-SCAL-002.

**Key technical decisions:** Budgets are enforced in CI so performance can't regress silently; Cloudflare caches public HTML at the edge and is purged by URL on change.

**Acceptance criteria:**
- Lighthouse CI (mobile) green: Performance ≥ 90, SEO 100, Accessibility ≥ 95, Best Practices ≥ 95 on all three pages.
- Member page JS ≤ 70 KB gzipped (bundle report).
- Local production build with Lighthouse mobile throttling: LCP < 2.5 s, CLS < 0.1 on a member page. (WebPageTest from Mumbai and `cf-cache-status: HIT` need the live CDN: moved to 8C.)
- **Smoke:** `pnpm test:smoke` passes.

## Phase 6 Exit Checklist

- [ ] 6A–6D acceptance criteria met
- [ ] Smoke tests passed and recorded for every sub-phase
- [ ] Rich Results Test clean (code-snippet mode)
- [ ] Performance budgets green locally (`pnpm lhci`); enforced in CI from 8A
- [ ] dev/ files updated
