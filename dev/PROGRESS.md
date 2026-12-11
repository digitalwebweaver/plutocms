# Progress

**Legend:** ⬜ not started · 🟨 in progress · ✅ done · ⛔ blocked

Mark a sub-phase ✅ only when its acceptance criteria **and** smoke test pass. Then update `dev/CURRENT-STATUS.md` and add an entry to the top of `dev/SESSION-LOG.md`.

## Phase 0 — Foundation ✅ (local, 2026-12-08)

| Sub-phase | Title | Status | Date | Notes |
|---|---|---|---|---|
| 0A | Repo scaffold | ✅ | 2026-12-08 | Docker check skipped (not installed, owner OK) |
| 0B | Design system | ✅ | 2026-12-08 | Tailwind v4 tokens, 30+ components, `/dev/design` + shell preview; native elements instead of shadcn (D1) |
| 0C | Database and schema | ✅ | 2026-12-08 | 32 tables on XAMPP MariaDB 10.4; seeds idempotent; int tests 7/7 |
| 0D | Runtime services | ✅ | 2026-12-08 | Redis/Mailpit/SeaweedFS native; health, worker, mail, signed uploads, CSP |

## Phase 1 — Auth and user management ✅ (signed off 2026-12-08)

| Sub-phase | Title | Status | Date | Notes |
|---|---|---|---|---|
| 1A | Password login, sessions, role redirect | ✅ | 2026-12-08 | Email/mobile + password, Argon2id, role dashboards, 403, logout |
| 1B | Invites, reset, OTP, magic link | ✅ | 2026-12-08 | Branded emails via Mailpit; password rules; `pnpm user:invite` |
| 1C | RBAC and LT terms | ✅ | 2026-12-08 | Q1/Q9 confirmed; 182-case permission matrix test; `/lt/terms` |
| 1D | 2FA, rate limits, lockout, honeypots | ✅ | 2026-12-08 | 2FA required by default, Super Admin can switch it off |
| 1E | Sessions, lifecycle, audit base, security emails | ✅ | 2026-12-08 | Security page, audit log, new-device email, idle timeout |
| ✅ CP | **Owner sign-off checkpoint** | ✅ | 2026-12-08 | Signed off by the owner |

## Phase 2 — Members, membership and teams

| Sub-phase | Title | Status | Date | Notes |
|---|---|---|---|---|
| 2A | Member records and LT member list | ✅ | 2026-12-08 | Q6 decided: no alumni |
| 2B | Bulk import | ✅ | 2026-12-08 | CSV + XLSX, background job |
| 2C | Membership tracking | ✅ | 2026-12-08 | Daily status job; reminders in 4C |
| 2D | Chapter teams and assignments | ✅ | 2026-12-08 | Phase 2 complete |

## Phase 3 — Microsite and editor

| Sub-phase | Title | Status | Date | Notes |
|---|---|---|---|---|
| 3A | PWA app shell | ✅ | 2026-12-09 | Installable, offline screen, transitions |
| 3B | Media pipeline | ✅ | 2026-12-09 | WebP variants, private drafts, PDF scan hook |
| 3C | Core section editors | ✅ | 2026-12-09 | Auto-save, LT banner + audit |
| 3D | Optional section editors | ✅ | 2026-12-09 | Drag reorder, toggles, testimonials pending |
| 3E | Draft, publish, preview, versions, completeness | ✅ | 2026-12-09 | Member page renderer built here |
| 3F | Slugs and approval queue | ✅ | 2026-12-09 | Q2 accepted; basic public routes added |
| 3G | Public member page | ✅ | 2026-12-09 | Lighthouse not run yet (D61) |

## Phase 4 — Enquiries and notifications

| Sub-phase | Title | Status | Date | Notes |
|---|---|---|---|---|
| 4A | Enquiry form and inbox | ✅ | 2026-12-09 | |
| 4B | Email infrastructure and enquiry emails | ✅ | 2026-12-09 | |
| 4C | Expiry reminders and grace period | ✅ | 2026-12-09 | |
| 4D | Push, notification emails, announcements | ✅ | 2026-12-09 | |

## Phase 5 — Chapter site and LT panel

| Sub-phase | Title | Status | Date | Notes |
|---|---|---|---|---|
| 5A | Chapter home page | ✅ | 2026-12-09 | From `html/` template; `/lt/chapter` editor |
| 5B | Directory and category pages | ✅ | 2026-12-09 | `/members`, category/city pages, rate-limited search |
| 5C | Visitor and join enquiries | ✅ | 2026-12-09 | `/visit`, `/join`, `/lt/visitors`, LT emails |
| 5D | Insights and chapter analytics | ✅ | 2026-12-09 | `/app/insights`, `/lt/analytics`, daily rollup |
| 5-fix | Public site rebuilt on the template (all 8 pages) + real roster import | ✅ | 2026-12-09 | owner correction; `site.css` generated from `html/`, `pnpm db:reset --yes --real` |
| 5E | LT dashboard and audit log viewer | ✅ | 2026-12-09 | `/lt` dashboard, `/lt/audit` + CSV, My activity |

## Phase 6 — Settings, SEO/AEO, performance

| Sub-phase | Title | Status | Date | Notes |
|---|---|---|---|---|
| 6A | Super Admin settings | ✅ | 2026-12-09 | `/admin` dashboard, 13 settings groups, email delivery + templates, maintenance, export |
| 6B | Metadata and structured data | ✅ | 2026-12-09 | Patterns ≤ 60/160, JSON-LD on member/home/directory pages, "In short" summary, Search and sharing screen |
| 6C | Crawl files, revalidation, IndexNow | ✅ | 2026-12-09 | sitemap.xml, robots.txt, llms.txt, revalidate job + IndexNow (off until key) |
| 6D | Performance hardening | ✅ | 2026-12-10 | Lighthouse CI budgets (D91/D92); /members 100, member 81, home 71 (PSI gate 8C); SEO/A11y/BP 100 |

## Phase 7 — Local hardening and acceptance

| Sub-phase | Title | Status | Date | Notes |
|---|---|---|---|---|
| 7A | Security review, backups, restore test (local) | ✅ | 2026-12-10 | Consent + privacy notice, data export/deletion, encrypted backups + tested restore, checklist signed off, axe sweep |
| 7B | End-to-end acceptance (local) | 🟡 | 2026-12-10 | Width sweep 360–1440 done (1 fix: share page at 1024); owner walkthrough in progress (`dev/7B-WALKTHROUGH.md`) |
| ✅ CP | **Owner sign-off: development complete** | ⬜ | | Then plan Phase 8 in detail |

## Phase 8 — Deployment and migration (outline)

| Sub-phase | Title | Status | Date | Notes |
|---|---|---|---|---|
| 8A | Repository and CI (first commit) | 🟡 | 2026-12-11 | Public repo digitalwebweaver/plutocms; GitHub Action builds the image to GHCR. Full CI checks (lint/tests on PRs) not yet |
| 8B | Staging and monitoring | ⬜ | | Needs Q7 hosting, VPS access, Sentry |
| 8C | Production infrastructure and data migration | 🟡 | 2026-12-11 | Running on the shared VPS (/opt/plutocms) at the test address; real roster imported. Waiting: lvbpluto.com A record → `go-live.sh`; real email (admin setting) |
| 8D | Pilot with 5 members | ⬜ | | |
| 8E | Production rollout | ⬜ | | |

## Planning Status

| Item | Status | Date |
|---|---|---|
| Requirements layer (`requirements/00–14`) | ✅ Created | 2026-12-08 |
| Plan docs (`plan/00–10`) | ✅ Created | 2026-12-08 |
| Phase specs (`plan/phases/phase-0…7`) | ✅ Created | 2026-12-08 |
| `design.md` | ✅ Created (to be reconciled with chapter HTML in 0B) | 2026-12-08 |
| `CLAUDE.md` and `dev/` tracking files | ✅ Created | 2026-12-08 |
| `plan/11-app-experience.md` (logged-in app design) | ✅ Created | 2026-12-08 |
| Open questions answered | 🟨 Most answered or accepted (2026-12-08); open: Q15 Cloudflare scope, Q3 domain, Q16 data centre | 2026-12-08 |
