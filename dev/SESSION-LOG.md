# Session Log

Append-only. Newest entry on top. One entry per session, using this format:

```
## YYYY-MM-DD — Phase X<letter>: <title>

### Done
- Built: …
- Files touched: …
- Deferred: … (why)
- Tests: unit N passed, integration N passed, e2e N passed
- Verification: `pnpm typecheck` ✓ · `pnpm lint` ✓ · `pnpm db:check` ✓
- Smoke test: `pnpm test:smoke` → result (N routes OK, N @smoke specs passed)
- Manual E2E: …

### Next
- <next sub-phase> — `plan/phases/phase-N-*.md` § <id>
```

---

## 2026-12-14 — Phase 8C: email-code login (D100), new member

### Done
- Added member Kalpesh Desai (Seven Corporation Property Broker, new category Property Broker) on live, with photo, published like the roster members (one-off script in the worker container, removed after).
- Built: login with an emailed code (Better Auth emailOTP plugin + `requestLoginCodeAction` / `verifyLoginCodeAction`); login page switch; 2FA accounts excluded; invited accounts activated by a code; plugin HTTP routes blocked.
- Files touched: src/server/auth/index.ts, src/server/auth/login-guard.ts, src/server/actions/auth.ts, src/app/api/auth/[...all]/route.ts, src/app/(auth)/login/{login-panel,code-form}.tsx, src/emails/template-defaults.ts, audit labels, requirements 01 and 10.
- Tests: unit 315 passed; integration auth-flows 8 passed; smoke auth-flows + auth + two-factor + security 50 passed (desktop and mobile).

## 2026-12-12 — Live fixes: old URLs, admin navigation, onboarding tools

### Done
- **Went live on lvbpluto.com** (`go-live.sh`). The owner was given the email-DNS fix for the team.
- **Old site addresses kept:**
  - `/chapter-members` (and categories), `/about-us`, `/contact-us` and `/leadership-team` are the real pages;
  - `/members`, `/about`, `/contact` and `/leadership` forward with a 301;
  - old `/member/<id>` pages forward to the member's page (12 matched by name) or the list; `/event/<id>` goes to `/events`.
- **Admin navigation regrouped**, with a "More" screen on phones. Members got a Setup column and filters, and "Get invite link" (Copy / WhatsApp).
- **Tests:**
  - unit 315 passed;
  - new smoke spec `admin-nav.spec.ts`;
  - full smoke run (2 workers): 218 passed, 13 failed. All 13 were on desktop. Most were tests clicking a link name that now also appears in the sidebar; those tests were scoped to `main`. The rest were timeouts under load.
  - rerun of the 11 affected files (1 worker): 68/68 passed.

### Next
- Owner tests the live admin. Email records are fixed by the owner's team; outgoing email is set in Settings.

---

## 2026-12-11 — Phase 8 (early): deployed to the VPS

### Done
- **GitHub:** the owner asked to upload. Public repo `digitalwebweaver/plutocms`; `roster/` is kept out (real member data); no Claude attribution. README rewritten with screenshots from the fictional test roster.
- **Deployment files:**
  - `Dockerfile` (one image for web, worker and scripts);
  - `.github/workflows/deploy.yml` (builds on GitHub and pushes to GHCR, so the shared VPS never builds);
  - `deploy/docker-compose.yml`, `deploy/.env.example`, `deploy/nginx.conf`, `deploy/go-live.sh`, `deploy/README.md`.
- **Server** (shared VPS, about 30 other apps, none touched):
  - `/opt/plutocms`, with secrets generated on the server;
  - containers `plutocms_*`, only `127.0.0.1:2093` published;
  - one new nginx site and a certbot certificate for `lvbpluto.208-87-135-37.sslip.io`;
  - migrations, buckets and the real roster seed (16 members) done;
  - Super Admin admin@digitalwebweaver.com.
- **Bugs found and fixed:**
  - the build crashed without a DB (`getChapter` opened the DB before `headers()`);
  - JSON columns were double-parsed on MariaDB 10.11 / MySQL 8 (`jsonStrings: true` in `src/db/index.ts`).
- **Database:** MariaDB 10.11 in production instead of MySQL 8. It is the engine the app was built and tested on, and its client gives `mysqldump` for backups.
- **Verification:**
  - `pnpm typecheck` ✓, unit 313 passed;
  - live: `/`, `/members`, `/about`, `/leadership`, `/events`, `/gallery`, `/contact`, `/login`, `/sitemap.xml`, `/robots.txt` and a member page all 200; `/api/health` ok;
  - worker ready;
  - phone-size screenshots fine;
  - the other sites on the server still 200.
- **Not run:** the full smoke suite against the live server. It creates test members, so it runs only against a throwaway database.

### Next
- Owner tests on the test address (7B walkthrough), sets the A records, then runs `go-live.sh`. After that: real email settings, off-server backup copy, Rich Results Test and PageSpeed on the live domain.

---

## 2026-12-10 — Phase 7A: Security review, backups, restore test

### Done
- **Concept A member page** (owner-approved redesign) is in; the "Chapter service" tab was removed from the section nav (owner request).
- **Consent and privacy (NFR-COMP-001):**
  - consent checkbox on the invite form (`consent_at`);
  - one-time `/consent` screen for older members;
  - public `/privacy` notice, a draft for owner approval (D94), linked from the footer and both forms.
- **Your data (NFR-COMP-002):**
  - `/app/profile/data`: JSON download, and a deletion request that notifies the Super Admin;
  - Super Admin download and anonymise on `/lt/members/[id]`, typing the name to confirm (D96);
  - everything audited.
- **Backups (NFR-AVAIL-002):**
  - `backup.db` worker job daily at 02:00 IST: mysqldump → gzip → AES-256-GCM → backups bucket, plus an encrypted media inventory;
  - retention setting ("Keep backups for", default 30 days);
  - `pnpm backup:run|list|restore`;
  - runbook `docs/runbooks/restore.md`.
- **Restore test:** backup → restore into `plutocms_restoretest` → 16/16 members, 34/34 tables → production server on :3103 served data that existed only in the restored copy → test DB dropped.
- **Security checklist** (`plan/05-security.md`) signed off with test references. `pnpm audit --prod`: no high or critical issues (1 moderate, dev-only, D93).
- **Accessibility sweep** (`tests/smoke/a11y.spec.ts`, axe WCAG 2.2 AA) over 29 screens. Fixed:
  - subtle grey token;
  - WhatsApp/Facebook button colours;
  - privacy link styling;
  - keyboard-focusable scroll strips;
  - opacity-dimmed text (counts, hidden page sections).
- `/privacy` no longer highlights "Members" in the header.
- Files touched:
  - `src/server/services/{member-data,backup}.ts`, `src/server/actions/{auth,members}.ts`, `src/server/auth/{actor,session,redirect}.ts`, `src/server/services/{invites,audit-log}.ts`, `src/server/settings/groups.ts`;
  - `src/app/(auth)/consent/*`, `src/app/(auth)/invite/[token]/invite-form.tsx`, `src/app/(public)/privacy/page.tsx`, `src/app/(app)/app/profile/{page.tsx,data/*,export/route.ts}`, `src/app/(lt)/lt/members/[id]/{page,member-actions}.tsx`;
  - `src/jobs/processors/system.ts`, `src/worker.ts`, `src/lib/{env,r2}.ts`, `src/middleware.ts`, `src/server/services/crawl.ts`, `src/db/seed.ts`;
  - `src/components/ui/{icon,overlay}.tsx`, `src/components/site/{shell,chrome,home,page-islands,visit-form}.tsx`, `src/components/site/member/enquiry-form.tsx`, `src/components/editor/layout-list.tsx`, `src/styles/site-extra.css`, `src/app/globals.css`, `design.md`;
  - `scripts/ops.ts`, `package.json`, `.env.example`, `.env.local`, `docs/runbooks/restore.md`, `plan/05-security.md`;
  - tests: `tests/integration/member-data.test.ts`, `tests/unit/backup.test.ts`, `tests/smoke/{a11y,privacy}.spec.ts`, smoke invite helpers (tick consent), `tests/smoke/routes.ts`, `tests/smoke/media.spec.ts` (clearer assertion).
- **Tests:** unit 313 passed · integration 186 passed (29 files).
- **Verification:** `pnpm typecheck` ✓ · `pnpm lint` ✓.
- **Smoke test** (`pnpm test:smoke`):
  - Full run: 202 passed, 23 failed. The a11y findings were real and were fixed; the rest were load timeouts. The PC was badly overloaded, with about 2 GB of RAM free and the build alone taking 15 minutes.
  - Rerun of the failed specs with 4 workers: 51 passed, 13 failed (timeouts, plus `/app/page` contrast, which was then fixed).
  - Final rerun of the failed specs with `--workers=1`: **46/46 passed**.
  - The 11 MB upload 400 seen under parallel load did not repeat with one worker: the request body was cut off under load, not a code bug.
- Screenshots (390 and 1280): `/privacy`, `/app/profile`, `/app/profile/data`.

### Next
- **7B: end-to-end acceptance** (owner walkthrough), then the development-complete sign-off.
- **Owner:**
  - approve the privacy notice wording (D94);
  - keep the backup key safe (D95);
  - Rich Results Test (D85);
  - real LT term dates (Q17).

---

## 2026-12-10 — Phase 6D: Performance hardening (Phase 6 complete)

### Done
- Built: Lighthouse CI (`pnpm lhci`, `lighthouserc.cjs`, `scripts/lhci.sh`; owner approved the download, D61), budgets per D91/D92. Image optimizer for content photos, preloaded main photos, member list on demand (`/api/roster`), module splits (`faq.tsx`, `member-card-link.tsx`), canonical fix, accessibility fixes (contrast, list markup, heading order, toggle roles).
- Measurement lesson: lhci with Playwright's Chromium / old headless mode reported 2–4 s of phantom blocking time; installed Chrome + `--headless=new` (as PageSpeed Insights) gives realistic numbers.
- Tried and undone: lazy hydration of below-the-fold sections; static hero (owner kept the slider after a side-by-side).
- Files touched: `lighthouserc.cjs`, `scripts/lhci.sh`, `package.json`, `next.config.ts`, `src/lib/{img,redis}.ts`, `src/app/api/roster/route.ts`, `src/app/(public)/{layout,page}.tsx`, `src/components/site/{chrome,home,home-islands,faq,member-card-link,other-members,contact,directory-grid,event-card,page-islands,parts}.tsx`, `src/components/site/member/member-page.tsx`, `src/styles/site-extra.css`, `.gitignore`, `eslint.config.mjs`, `tsconfig.json` (Next added the build-folder type paths).
- Tests: unit 311 passed · integration 182 passed
- Verification: `tsc` ✓ · `pnpm lint` ✓ · `pnpm lhci` ✓ (exit 0; warnings for home/member performance per D92)
- Lighthouse (08:27–08:32, median of 3): `/` 71 · SEO 100 · A11y 100 · BP 100 · CLS 0 · JS 130 KB; `/members` 100 · 100 · 100 · 100; member page 81 · 100 · 100 · 100. Before 6D: 45 / 71 / 51, SEO 92, A11y 85–92.
- Smoke test: `pnpm test:smoke` (08:05–08:17) → 207 passed, 2 failed (password-reset login timeout under load — passes alone; reminders: an overdue scheduled daily job fired at worker start after the PC slept, so the reminder went out before the test looked → fixed `forgetDatabase()` to clear the smoke DB's queue keys); `pnpm test:smoke reminders auth-flows` on a fresh DB → **11 passed**. Settings pass 5/5.
- Manual E2E: slider vs static hero side by side at 390 and 1280 (owner chose to keep the slider); lazy-section behaviour checked in the browser before it was undone.

### Next
- Owner: Phase 6 review (Rich Results Test D85, public site review), then Phase 7 — launch readiness — `plan/phases/phase-7-launch.md`.

---

## 2026-12-09 — Phase 6C: Crawl files, revalidation, IndexNow

### Done
- Built: `sitemap.xml` (lastmod, images), `robots.txt` (private paths closed, AI-crawler switch), `llms.txt` (switch), IndexNow key file, `revalidate` queue job (internal revalidate endpoint for worker-made changes + IndexNow), `refreshPublic()` on publish / status / slug / approvals / public settings, daily job refresh (D75), Search Console verification tag. "Analytics ID" setting removed (D90).
- Files touched: `src/server/services/{crawl,revalidation,chapter-home}.ts`, `src/server/refresh.ts`, `src/jobs/processors/{revalidate,system}.ts`, `src/worker.ts`, `src/app/{sitemap,robots}.ts`, `src/app/{llms.txt,indexnow-key.txt}/route.ts`, `src/app/api/internal/revalidate/route.ts`, `src/app/(public)/layout.tsx`, `src/server/actions/{page,members,slugs,settings}.ts`, `src/lib/env.ts`, `src/server/settings/groups.ts`, `tests/unit/{crawl,directory}.test.ts`, `tests/integration/revalidation.test.ts`, `tests/smoke/crawl.spec.ts`.
- Tests: unit 311 passed (+3) · integration 182 passed (+4: job calls endpoint with token then IndexNow, IndexNow failure retried, token check, suspended member leaves sitemap and llms.txt)
- Verification: `tsc` ✓ · `pnpm lint` ✓ · `pnpm check:imports` ✓ (43 modules)
- Smoke test: `pnpm test:smoke` (23:19–23:28) → **209 passed, 0 failed**, settings pass 5/5.
- Manual E2E: robots.txt, llms.txt and sitemap.xml checked on the dev preview; llms.txt meeting wording fixed (kept as entered).

### Next
- 6D — Performance hardening — `plan/phases/phase-6-settings-seo-performance.md` § 6D (D61 Lighthouse download needs owner OK; D87).

---

## 2026-12-09 — Phase 6B: Metadata and structured data

### Done
- Built: titles/descriptions from Settings → SEO patterns (≤ 60 / ≤ 160, member override), factual "In short" summary on member pages, JSON-LD on member pages (LocalBusiness subtype, Person with chapter roles, Organization, WebPage with breadcrumbs and dateModified, FAQPage, services, reviews), home (WebSite, Organization with members, recurring meeting Event, dated events), directory and category pages (CollectionPage + ItemList); editor "Search and sharing" screen.
- Files touched: `src/server/seo/{meta,member,jsonld}.ts`, `src/server/public-page.ts`, `src/server/services/{publishing,page-editor}.ts`, `src/components/site/json-ld.tsx`, `src/components/site/member/member-page.tsx`, `src/components/editor/{screens,sections}.tsx`, `src/app/(public)/{page,[slug]/page,members/page,members/[listing]/page}.tsx`, `src/styles/site-extra.css`, `package.json` (schema-dts dev), `tests/unit/seo.test.ts`, `tests/integration/publishing.test.ts`, `tests/smoke/seo.spec.ts`.
- Tests: unit 308 passed (+11 SEO) · integration 178 passed (+1: published page JSON-LD has no private fields)
- Verification: `tsc` ✓ · `pnpm lint` ✓ · `pnpm check:imports` ✓ · `pnpm audit --prod`: pre-existing moderate only
- Smoke test: full run (22:33–22:44) → 200 passed, 1 failed (React #418 on `/` mobile, D87), settings pass 5/5; after the tagline fix `pnpm test:smoke seo public-page directory routes` → 49 passed, 2 failed (#418 on `/members/technology-vadodara` while seo.spec edited a Technology member); the same route alone → 6/6 passed on the production build. Logged as D87.
- Manual E2E: screenshots of the member page summary (390/1280) and the Search and sharing screen; found and fixed a repeated business name in automatic descriptions.

### Next
- 6C — Crawl files, revalidation, IndexNow — `plan/phases/phase-6-settings-seo-performance.md` § 6C.
- Owner: Rich Results Test (D85), public site review.

---

## 2026-12-09 — Phase 6A: Super Admin settings (+ password-only login, member page hero)

### Done
- Built: `/admin` dashboard (health incl. worker heartbeat and last backup, counts, failed emails, member totals, activity); `/admin/settings` with 13 groups (validated, audited, Restore defaults, public pages refreshed); Email delivery (server / SMTP / SES, encrypted secrets, send test); email template editor for all 15 emails (live preview, send test, restore); maintenance mode (503 + Retry-After, login keeps working); "Export all data" ZIP. Settings cached in Redis with invalidation.
- Owner requests: password-only login (D81: email-code and magic-link removed, endpoints 404); member page hero redesign (desktop digital-card panel with QR; phone contact-card hero, one bottom bar at a time, one-line breadcrumb).
- Fixes on the way: an overwritten `src/server/actions/settings.ts` (the 2FA switch action) restored word for word from the session history; audit entries show nothing instead of a hash for failed-login identifiers; smoke settings specs run as a separate pass.
- Files touched (main): `src/server/settings/{index,defaults,groups}.ts`, `src/server/services/{settings-admin,email-copy,mail-delivery,data-export,system-health,notifications,enquiries,chapter-home,audit-log}.ts`, `src/emails/{copy-email.tsx,template-defaults.ts}` (deleted `auth,enquiry,expiry,notice.tsx`), `src/lib/{mailer,redis,secret-box}.ts`, `src/server/email/auth-emails.ts`, `src/server/auth/index.ts`, `src/server/actions/{settings,auth}.ts`, `src/middleware.ts`, `src/worker.ts`, `src/app/(admin)/admin/{page.tsx,export/route.ts,settings/**}`, `src/components/app/{settings-form,settings-nav,template-editor,dashboard}.tsx`, `src/components/site/{contact.tsx,member/member-page.tsx,member/islands.tsx}`, `src/styles/site-extra.css`, `src/app/(auth)/login/login-panel.tsx` (deleted `code-form.tsx`), `drizzle/0007_email_template_preview.sql`, `playwright.config.ts`, `scripts/{smoke.sh,smoke-db.ts,db-reset.ts}`, `requirements/01,10`, `plan/00,04,11`.
- Tests: unit 298 passed (+10: copy renderer safety, sealed secrets, schemas) · integration 180 → all passed (+13 `settings-admin`, passwordless endpoints 404)
- Verification: `tsc` ✓ · `pnpm lint` ✓ · `pnpm db:check` ✓ · `pnpm check:imports` ✓ (41 modules) · `pnpm audit --prod`: 1 moderate, pre-existing (esbuild via better-auth → drizzle-kit dev tooling)
- Smoke test: `pnpm test:smoke` (finished 22:16) → main pass 192 passed, 3 failed (timeouts under load), settings pass **5 passed**; the 3 rerun alone → 11/11 passed. Earlier runs at 21:50 / 22:00 failed different tests each time (load), plus one real issue found and fixed in between.
- Manual E2E: screenshots at 390 and 1280 of `/login`, `/admin`, `/admin/settings`, member pages group, email delivery, templates list, template editor; member page hero before/after at 390 and 1280; bottom-bar swap checked by scrolling.

### Next
- 6B — Metadata and structured data — `plan/phases/phase-6-settings-seo-performance.md` § 6B.
- Owner: public site review (Phase 5 exit), D80 (recommendations given).

---

## 2026-12-09 — Phase 5E: LT dashboard and audit log viewer

### Done
- Built: LT dashboard `/lt` (counts for approvals, expiring soon, new visitors, emails not delivered; past-grace prompt; failed-emails list; recent activity; every LT tool), audit log `/lt/audit` (filters, before/after table per entry, pagination, CSV export for President/Super Admin), member "My activity" `/app/profile/activity`.
- Fixes on the way: database session time zone set to UTC (XAMPP on IST stored `CURRENT_TIMESTAMP` 5½ h off; showed as an audit date-filter test failing after 00:00 IST); duplicate fixture name ("Irfan Pathan · Pixelbird" for `member.code2`, renamed Nisha Rathod) broke the teams smoke test; login audit entries show the browser instead of a hash; smoke builds moved to `.next-smoke` (a running `next dev` on :3005 overwrote `.next` mid-run).
- Files touched: `src/server/services/audit-log.ts`, `src/components/app/audit-list.tsx`, `src/app/(lt)/lt/{page,audit/page,audit/export/route}.tsx|ts`, `src/app/(app)/app/profile/{page,activity/page}.tsx`, `src/db/index.ts`, `next.config.ts`, `scripts/smoke.sh`, `eslint.config.mjs`, `.gitignore`, `tests/fixtures/users.ts`, `tests/smoke/{audit,helpers}.ts`, `tests/unit/audit-log.test.ts`, `tests/integration/audit-log.test.ts`.
- Tests: unit 288 passed · integration 167 passed (audit-log 7, incl. UTC clock check)
- Verification: `tsc` ✓ · `pnpm lint` ✓
- Smoke test: `pnpm test:smoke audit` → 4 passed. Full run on a loaded machine (next dev + another session + VS Code; 18.6 min): 171 passed, 24 failed (timeouts, DB `ETIMEDOUT`, "DNS lookup for localhost timed out", plus 1 broken screenshot helper). `--last-failed` → 8 passed; one real fault found (duplicate fixture), fixed; `--last-failed` again → **16 passed**. Every smoke spec has now passed.
- Manual E2E: screenshots of `/lt`, `/lt/audit` (entry expanded), `/app/profile/activity` at 390 and 1280.

### Next
- 6A — Super Admin settings — `plan/phases/phase-6-settings-seo-performance.md` § 6A.
- Phase 5 exit: owner review of the public site against the template.

---

## 2026-12-09 — Phase 5 correction: public site rebuilt on the owner's template + real roster

### Done
- Built: every template page (`html/index, about, leadership, members, member, events, gallery, contact`) as the public site, using the template's own CSS (`src/styles/site.css`, generated by `pnpm site:css`, scoped under `.site`) and markup; template JS ported to small islands (slider, acronym, step explorer, members explorer, message tabs, quick-view sheet, search, drawer, tab bar, section scroll-spy, lightboxes, events tabs, gallery filters, FAQ). New routes `/about`, `/leadership`, `/events`, `/gallery`, `/contact`. Real chapter imported from the owner's roster PDF (`roster/`, `src/db/seed-real.ts`, `pnpm db:seed:real`, `pnpm db:reset --yes --real`).
- Fixes found on the way: `.site{overflow-x:clip}` (the template's `hidden` would break sticky), inline svg vs Tailwind reset, count-up moved into React (`CountUp`; DOM text edits caused hydration error #418), map click-to-load (Google iframe console errors + privacy), toast without `role=status`, smoke script clears the data cache on exit (a `pnpm start` after a smoke run served smoke members whose photos 404), login-code test uses its own fixture accounts (`member.code1/2@test.local`, raced with parallel logins).
- Files touched: `scripts/site-css.ts`, `src/styles/{site,site-extra}.css`, `src/components/site/{chrome,shell,parts,content,home,home-islands,event-card,page-islands,contact,directory,directory-grid,other-members,visit-form}.tsx|ts`, `src/components/site/member/{member-page,islands,enquiry-form}.tsx`, `src/app/(public)/{layout,page}.tsx`, `src/app/(public)/{about,leadership,events,gallery,contact,visit,join,members,members/[listing],[slug],m/[id]}/page.tsx`, `src/app/(preview)/preview/[memberId]/page.tsx`, `src/server/services/chapter-home.ts` (`publicRoster` + role, tagline, refer, public phone/WhatsApp), `src/server/public-page.ts` (`cachedChapterSite`), `src/db/seed-real.ts`, `scripts/{seed,db-reset}.ts`, `scripts/smoke.sh`, `package.json`, `tests/fixtures/users.ts`, `tests/unit/directory.test.ts`, `tests/smoke/{directory,public-page,auth-flows}.spec.ts`, `roster/roster.json`, `roster/photos/*`. Removed `src/components/site/{breadcrumbs,member-card}.tsx`.
- Data: dev DB backed up to `.data/backups/plutocms-before-real-2026-12-09.sql`, then rebuilt with the real chapter (16 members, 30 images, 2 LT terms, 11 co-ordinator roles, 6 home blocks). Import re-run twice: no duplicates.
- Verification: `tsc` ✓ · `pnpm lint` ✓ · `pnpm build` ✓ · side-by-side screenshots template vs site at 1280 and 390 px for all 8 pages · production server: 24 home loads, 0 hydration errors, 0 404s.
- Smoke test: `pnpm test:smoke` → 192 passed, 3 skipped, 1 failed (login-code race, fixed); final full run 188 passed / 5 timeouts on a loaded machine (13 min vs 6), all in security/2FA specs this work didn't touch; `pnpm test:smoke security two-factor` → **22 passed**. Earlier full runs after the site fixes: 192 passed.
- Open questions Q17–Q22 added to `dev/CURRENT-STATUS.md` (term dates, editable inner pages, contact tabs, hot categories, `roster/` out of git, member details).

### Next
- Owner review of the public site (`pnpm dev` → http://localhost:3005), answers to Q17 and Q22.
- 5E — LT dashboard and audit log viewer — `plan/phases/phase-5-chapter-site-lt-panel.md` § 5E.

---

## 2026-12-09 — Phase 5D: Insights and chapter analytics

### Done
- Built: member insights `/app/insights` (7/30/90 days: views, visitors, enquiries, calls, WhatsApp, emails shown, directions, contact saves, shares, traffic sources by category), LT `/lt/analytics` (totals, enquiries generated, top 10 pages, top 10 completeness, pages that need work with links to the editor), daily `analytics.rollup` job (01:00 IST, purges raw events after 90 days), tracked Share button on member pages.
- Files touched: `src/server/services/insights.ts`, `src/components/app/insights.tsx`, `src/app/(app)/app/insights/page.tsx`, `src/app/(lt)/lt/{page,analytics/page}.tsx`, `src/components/site/member/{islands,member-page}.tsx`, `src/jobs/processors/system.ts`, `src/worker.ts`, `src/db/seed.ts`, `tests/integration/insights.test.ts`, `tests/smoke/insights.spec.ts`.
- Tests: integration `insights` 3 passed (totals per window match seeded events; member own only, LT any + chapter; rollup idempotent, today excluded, >90-day raw purged). Bot filtering already covered by `tracking.test.ts`.
- Verification: `pnpm typecheck` ✓ · `pnpm lint` ✓ · `pnpm check:imports` ✓ (34 modules)
- Smoke test: first run 188 passed / 1 failed (mobile: seeded page had no WhatsApp button — the desktop run only passed because another test had republished the page). Fixed the seed (public WhatsApp number on published fixtures); full rerun → **189 passed, 3 skipped, 0 failed**. After the layout fix: `pnpm test:smoke insights` → 4 passed.
- Manual E2E: screenshots of `/app/insights` and `/lt/analytics` at 390 and 1280; fixed uneven stat tiles (featured tiles only when more than four) and the over-long completeness list (top 10; needs-work sorted unpublished first).

### Next
- 5E LT dashboard and audit log viewer — `plan/phases/phase-5-chapter-site-lt-panel.md` § 5E

---

## 2026-12-09 — Phase 5C: Visitor and join enquiries

### Done
- Built: `/visit` and `/join` forms (same spam rules as member enquiries), LT emails to configured recipients or the current LT (plain addresses supported), LT inbox `/lt/visitors` (status tabs, detail with Call / WhatsApp / Email, assign to a current LT member, status, notes, audited), dashboard row with new count.
- Files touched: `src/server/services/{visitors,enquiries,notifications}.ts`, `src/server/actions/visitors.ts`, `src/app/(public)/{visit,join}/page.tsx`, `src/app/(lt)/lt/{page,visitors/page,visitors/[id]/page,visitors/[id]/visitor-form}.tsx`, `src/components/site/{home,visit-form,shell}.tsx`, `src/components/ui/pills.tsx`, `tests/integration/visitors.test.ts`, `tests/smoke/{visitors.spec,routes}.ts`.
- Owner decision: email delivery settings will be configurable by the Super Admin (D77, 6A).
- Tests: integration `visitors` 3 passed (row kind visit + email per LT person; configured plain address replaces the LT; assign to Secretary audited; non-LT assignee refused; member 403). Full integration 156/157 (SMTP delivery test timed out under load; passed alone 7/7).
- Verification: `pnpm typecheck` ✓ · `pnpm lint` ✓ · `pnpm check:imports` ✓ (33 modules)
- Smoke test: `pnpm test:smoke` → 174 passed, 3 skipped, 11 failed (all timeouts while CPU was at ~98% from other apps; worker logged "DNS lookup for localhost timed out"); `--last-failed` → 11 passed. New visitors specs passed on mobile and desktop.
- Manual E2E: screenshots of `/visit`, `/join` (390, 1280: no horizontal scroll, no errors), `/lt/visitors` and a request (390, 1280). Tightened the top spacing of `/visit` and `/join` (`Section tight`).

### Next
- 5D insights and chapter analytics — `plan/phases/phase-5-chapter-site-lt-panel.md` § 5D

---

## 2026-12-09 — Phase 5B: Directory and category pages

### Done
- Built: `/members` directory (cards A–Z by business, category chips, server search incl. taglines and about text), `/members/<category>` and `/members/<category>-<city>` pages (404 when empty), `/directory` → 301, member-page breadcrumb + "Other members in LVB Pluto" (max 6, same category first), search rate limit 60/min per IP with DNS-verified crawlers exempt.
- Fixes: public roster now hides members past grace (auto-hide on), like member pages; publish/status/category changes now refresh home and directory (tag `directory`).
- Files touched: `src/server/services/{directory,chapter-home,publishing}.ts`, `src/server/public-page.ts`, `src/lib/crawlers.ts`, `src/app/api/members/search/route.ts`, `src/app/(public)/members/{page,[listing]/page}.tsx`, `src/app/(public)/[slug]/page.tsx`, `src/components/site/{member-card,directory,directory-grid,breadcrumbs,other-members,home,shell}.tsx`, `src/server/actions/{members,page}.ts`, `next.config.ts`, `tests/unit/directory.test.ts`, `tests/integration/directory.test.ts`, `tests/smoke/{directory.spec,routes}.ts`.
- Tests: unit `directory` 5 passed; integration `directory` 1 passed (suspended, draft and past-grace members hidden; search matches tagline; `%` literal).
- Verification: `pnpm typecheck` ✓ · `pnpm lint` ✓
- Smoke test: `pnpm test:smoke` → 175 passed, 3 skipped, 2 failed (bulk import and email-code login timeouts on the loaded PC); `--last-failed` → 2 passed.
- Manual E2E: screenshots of `/members`, `/members/technology-vadodara`, `/bytenap-networks` at 390 and 1280: no horizontal scroll, no failed requests or console errors.

### Next
- 5C visitor and join enquiries — `plan/phases/phase-5-chapter-site-lt-panel.md` § 5C

---

## 2026-12-09 — Phase 5A: Chapter home page

### Done
- Built: chapter home page at `/` from the owner's template (hero, about, stats, how it works, members, leadership + teams, messages, events, testimonials, visit), shared chapter header/footer on public pages, "Request a seat" form (`POST /api/visit`), `/lt/chapter` block editor for the LT roles in settings and the Super Admin.
- Files touched: `src/server/services/{chapter-home,enquiries}.ts`, `src/server/actions/chapter-home.ts`, `src/app/(public)/{layout,page}.tsx`, `src/app/api/visit/route.ts`, `src/components/site/{shell,home,visit-form}.tsx`, `src/components/site/member/member-page.tsx`, `src/app/(lt)/lt/{page,chapter/page,chapter/block-editor}.tsx`, `src/app/globals.css` (marquee), `src/server/settings/defaults.ts`, `tests/integration/chapter-home.test.ts`, `tests/smoke/{chapter-home.spec,helpers}.ts`.
- Deferred: chapter image upload (D71), visit inbox/emails (D72, 5C).
- Tests: integration `chapter-home` 4 passed (defaults merge, validation, editor roles incl. VP/secretary blocked when settings allow only the President, hidden members excluded from roster and teams).
- Verification: `pnpm typecheck` ✓ · `pnpm lint` ✓ · `pnpm check:imports` ✓ (31 modules)
- Smoke test: `pnpm test:smoke` → 150 passed, 2 skipped, 18 failed: 17 timeouts on the loaded PC + `/` desktop console 404 (smoke helper made avatar rows without files; fixed). `pnpm test:smoke --last-failed` → 18 passed.
- Manual E2E: screenshots at 390 and 1280: no horizontal scroll, no failed requests.

### Next
- 5B directory and category pages — `plan/phases/phase-5-*.md` § 5B

---

## 2026-12-09 — Phase 4D: Push, notification emails and announcements (Phase 4 complete)

### Done
- Built: web push (VAPID, subscriptions per device, worker delivery, gone devices removed, service worker shows and opens notices), in-app notifications (`/app/notifications`, bell on Home), member settings (push on this device, announcement emails off), events for approval results / LT edits (once per LT per member per day) / status changes / new enquiries (push), announcements (`/lt/announcements`, active members only, batches of 50, in-app + optional push and email, retries never duplicate).
- Files touched: `src/server/services/{notifications,events,push,announcements,approvals,members,enquiries,page-editor,page-sections,profiles}.ts`, `src/server/actions/notifications.ts`, `src/emails/notice.tsx`, `src/jobs/processors/email.ts`, `public/sw.js`, `src/app/(app)/app/{page,notifications/*,profile/page}.tsx`, `src/app/(lt)/lt/{page,announcements/*}.tsx`, `src/db/schema/{notifications,auth}.ts`, `drizzle/0006_notifications_inapp.sql`, `src/lib/env.ts`, `.env.example`, `tests/integration/{events,db}.test.ts`, `tests/smoke/announcements.spec.ts`.
- Dependency: `web-push` (+ types). `pnpm audit --prod`: only the existing moderate esbuild.
- Acceptance: slug approved → email + in-app + push delivered to a test subscription (local HTTPS fake push service); LT edit → "Your page was updated by Secretary" (once per day); announcement with email → one per active member, suspended excluded; opted-out member gets in-app only and still gets enquiry emails; smoke: LT announcement → member's app + Mailpit.
- Fixes during the phase: `web-push` needs a namespace import outside Next.js (caught by `pnpm check:imports`); retried announcement batches no longer add duplicate in-app notices.
- Decisions: D69–D70.
- Tests: unit 280 passed, integration 149 passed.
- Verification: `pnpm typecheck` ✓ · `pnpm lint` ✓ · prettier ✓ · `pnpm db:check` ✓ · `pnpm check:imports` ✓
- Smoke test: `pnpm test:smoke` → 165 passed + 1 skipped by design (3.7 min).

### Next
- Phase 5 (5A) per `plan/10-phase-roadmap.md`

---

## 2026-12-09 — Phase 4C: Expiry reminders and grace period

### Done
- Built: expiry reminders in the daily job (nearest of 30 / 7 / 0 days from settings, re-planned from the current expiry date, catch-up after a missed day, at most once per member + expiry + threshold via `notification_log.dedupe_key`), urgent 7-day email, "contact to renew" (Treasurer / President), one daily LT summary per LT holder, grace period with optional auto-hide (page and form hidden after grace, back on renewal).
- Files touched: `src/server/services/{reminders,notifications,public-member}.ts`, `src/emails/{expiry.tsx,template-defaults.ts}`, `src/jobs/processors/system.ts`, `src/db/schema/notifications.ts`, `drizzle/0005_notification_dedupe.sql`, `tests/integration/reminders.test.ts`, `tests/smoke/reminders.spec.ts`.
- Acceptance: expiry − 30 → one member email + one LT summary, same day again → none; changed expiry → next reminders follow the new date; suspended → suppressed; grace 15 + auto-hide → hidden from day 16, off → stays live; `pnpm job:run system.membership.daily` completes through the worker and the email reaches Mailpit (smoke).
- Decisions: D67–D68.
- Tests: unit 280 passed, integration 145 passed.
- Verification: `pnpm typecheck` ✓ · `pnpm lint` ✓ · prettier ✓ · `pnpm db:check` ✓ · `pnpm check:imports` ✓
- Smoke test: `pnpm test:smoke` → 159/164 + 1 skipped (by design); 4 failures during a ~3-minute stall on the PC (three tests > 3 min at the same time, one connection reset; no server errors) → `--last-failed` 4/4. Run took 10.7 min: the test speed-up (shared logins, retries) is now recommended before more phases.

### Next
- 4D — Push, notification emails and announcements (last of Phase 4)

---

## 2026-12-09 — Phase 4B: Email infrastructure and enquiry emails

### Done
- Built: notifications service (central suppression, `notification_log` for every email, queued sending with 3 attempts and backoff), `email` worker processor, branded enquiry email (HTML + plain text, WhatsApp / email reply buttons, IST time, source page, inbox link), security emails logged, SES/SNS feedback webhook with signature verification (bounce / complaint / delivery), "Email not reachable" flag (migration 0004) shown to the LT and cleared when the address changes, email DNS records documented for Phase 8.
- Files touched: `src/server/services/{notifications,ses-webhook,enquiries,public-member,members}.ts`, `src/server/email/auth-emails.ts`, `src/emails/enquiry.tsx`, `src/jobs/processors/email.ts`, `src/worker.ts`, `src/app/api/webhooks/ses/route.ts`, `src/lib/env.ts`, `src/db/{index.ts,schema/auth.ts}`, `drizzle/0004_email_bounced.sql`, `scripts/ops.ts`, `src/app/(lt)/lt/members/[id]/page.tsx`, `plan/phases/phase-8-deployment-migration.md`, `tests/integration/{notifications,members}.test.ts`, `tests/smoke/enquiries.spec.ts`.
- Acceptance: enquiry → email in Mailpit within 10 s with name, phone, message, page URL, IST time, reply buttons, plain-text part (smoke); suspended member → nothing queued, log `suppressed`; send failure → `queued` then `failed` on the 3rd attempt; signed SES bounce → `bounced` + member flagged; tampered or foreign SNS messages refused.
- Fix: the invite CLI never exited once security emails were logged (shared DB pool open) → `closeDb()`; this had hung a smoke run.
- Decisions: D63–D66.
- Tests: unit 280 passed, integration 140 passed.
- Verification: `pnpm typecheck` ✓ · `pnpm lint` ✓ · prettier ✓ · `pnpm db:check` ✓ · `pnpm check:imports` ✓
- Smoke test: `pnpm test:smoke` → 162 passed (6.8 min).

### Next
- 4C — Expiry reminders and grace period

---

## 2026-12-09 — Phase 4A: Enquiry form and inbox

### Done
- Built: enquiry form on member pages (honeypot, minimum fill time, privacy note, service prefill, 5 per network per hour, duplicates within 10 minutes folded, IP stored only as a salted hash), `POST /api/enquiries`, member inbox `/app/enquiries` + detail with Call / WhatsApp / Email and status, Enquiries tab badge, Home card.
- Files touched: `src/server/services/enquiries.ts`, `src/server/actions/enquiries.ts`, `src/app/api/enquiries/route.ts`, `src/components/site/member/{enquiry-form,member-page}.tsx`, `src/app/(app)/app/enquiries/**`, `src/app/(app)/{layout,app/page}.tsx`, `src/components/app/member-home.tsx`, `src/app/(lt)/lt/members/[id]/preview/page.tsx`, `tests/integration/enquiries.test.ts`, `tests/smoke/{enquiries,public-page}.spec.ts`.
- Acceptance: valid → 201 + confirmation + row linked to the member; 6th from one network in an hour → 429; same phone within 10 minutes → one row; honeypot → no row; member sees it in the inbox, another member → 403 on its detail; smoke submit → inbox.
- Screenshots reviewed (390px): form, inbox, detail.
- Tests: unit 280 passed, integration 132 passed.
- Verification: `pnpm typecheck` ✓ · `pnpm lint` ✓ · prettier ✓ · `pnpm db:check` ✓ · `pnpm check:imports` ✓
- Smoke test: `pnpm test:smoke` → 155/162; 7 timeouts under load (no server errors), `--last-failed` → 7/7 in 35 s.

### Next
- 4B — Email infrastructure and enquiry emails

---

## 2026-12-09 — Phase 3G: Public member page (Phase 3 complete)

### Done
- Built: cached public page at `/<slug>` and `/m/<id>` with metadata (title, description, canonical, Open Graph), polite not-available page (404 + noindex), Chapter service section, member accent colour (Hero editor → page colour), "Last updated", first-party tracking (`/api/track`, views + taps), Save contact (`/api/vcard`), QR codes (`/api/qr`), share images (`/api/share-image`, 1080×1080 / 1080×1920), Share screen `/app/share`; preview frame fills the screen with "Open full size" (owner feedback: desktop preview was hard to see).
- Files touched: `src/server/public-page.ts`, `src/server/services/{share,tracking,publishing,page-editor}.ts`, `src/lib/vcard.ts`, `src/app/(public)/[slug]/{page,not-found}.tsx`, `src/app/(public)/m/[id]/page.tsx`, `src/app/api/{track,vcard/[id],qr/[id],share-image/[id]}/route.ts`, `src/app/(app)/app/share/*`, `src/app/(app)/app/profile/page.tsx`, `src/components/site/member/{member-page,islands}.tsx`, `src/components/editor/{sections,screens,preview-frame}.tsx`, `src/server/actions/{members,slugs,teams,lt-terms}.ts` (cache revalidation), `scripts/{smoke.sh,db-reset.ts}`, `tests/unit/{vcard,page-editor}.test.ts`, `tests/integration/tracking.test.ts`, `tests/smoke/public-page.spec.ts`.
- Acceptance: e-card at 390 and site layout with section nav at 1280; HTML without JS contains business name, services and contact; no membership dates, hidden phone or hidden email in HTML or vCard (also the Phase 2 exit item); vCard 3.0 parses (unit) and downloads; suspended member → not available; badges respect settings; seeded page 200 at both viewports with no console errors.
- Not done: Lighthouse (download blocked by the permission check, needs the owner's OK, D61); 410 status (D59); layout variants (D60).
- Fixes: pages without layout rows showed no sections; Next data cache outlived smoke databases (cleared per run and on db:reset); page colour field rejected "no colour" so Hero saves failed (caught by smoke; schema + exact "Saved" checks + unit test).
- Tests: unit 280 passed, integration 126 passed.
- Verification: `pnpm typecheck` ✓ · `pnpm lint` ✓ · prettier ✓ · `pnpm db:check` ✓ · `pnpm check:imports` ✓
- Smoke test: `pnpm test:smoke` → 152/158; the Hero-save bug (4 tests) fixed and 2 load timeouts; affected specs rerun on a fresh build → 28/28.

### Next
- Phase 4 (4A) per `plan/10-phase-roadmap.md`. Owner: Lighthouse OK? dev DB reset?

---

## 2026-12-09 — Phase 3F: Slugs and approval queue

### Done
- Built: page addresses with live availability, reserved words, suggestions (city), cooldown (members only), LT approval of new and changed addresses, old addresses redirect permanently to the current one (no chains, never reassigned), `/m/<id>` short link, approval queue `/lt/approvals` (addresses, first publishes, testimonials; before/after; approve / reject with reason; never your own request), basic public `/<slug>` page.
- Files touched: `src/server/services/{slugs,approvals,public-member}.ts`, `src/server/actions/slugs.ts`, `src/components/app/{slug-form,slug-screen}.tsx`, `src/app/(app)/app/profile/{page,slug/page}.tsx`, `src/app/(lt)/lt/{page,approvals/*}.tsx`, `src/app/(lt)/lt/members/[id]/{member-actions,slug/page}.tsx`, `src/app/(public)/[slug]/page.tsx`, `src/app/(public)/m/[id]/page.tsx`, `tests/integration/slugs.test.ts`, `tests/smoke/{slugs,publish}.spec.ts`, `tests/smoke/helpers.ts` (`fillRequired`).
- Acceptance: "Shah Interiors" → shah-interiors; admin → reserved; taken → suggestions with city; request → pending, approve → resolves; change → old slug redirects to the new one, no chains after a second change; `/m/<id>` forwards to the current slug; second change within 90 days blocked for the member, allowed for the LT; LT approving their own request → 403; first publish with approval on → pending, live after approval; smoke: request → approve → page resolves.
- Decisions: D55–D58.
- Screenshots reviewed (390px): address screen (reserved + suggestions), approval queue.
- Tests: unit 277 passed, integration 124 passed.
- Verification: `pnpm typecheck` ✓ · `pnpm lint` ✓ · prettier ✓ · `pnpm db:check` ✓ · `pnpm check:imports` ✓
- Smoke test: `pnpm test:smoke` → 144/146; 2 failures were two specs sharing fixture accounts in parallel → slug spec now uses its own fresh member; both specs rerun on a fresh build → 10/10.

### Next
- 3G — Public member page (last of Phase 3)

---

## 2026-12-09 — Phase 3E: Draft, publish, preview, versions, completeness

### Done
- Built: Publish (validation with "Go to section" sheet; first publish → LT approval when `approvals.firstPublish` is on; otherwise live at once), snapshots to `profile_versions` (newest 10 kept), Restore to draft, completeness meter with tips (stored in `members.completeness`), publish status line, live preview at phone and desktop width, and the member page component (template look) used by the preview and, in 3G, by the public page.
- Files touched: `src/server/services/publishing.ts`, `src/server/services/page-sections.ts`, `src/server/actions/page.ts`, `src/components/site/member/{member-page,islands}.tsx`, `src/components/editor/{preview-frame,publish-bar,screens}.tsx`, `src/app/(preview)/**`, `src/app/(app)/app/page/{preview,versions}/page.tsx`, `src/app/(lt)/lt/members/[id]/page/{preview,versions}/page.tsx`, `src/middleware.ts`, `tests/integration/publishing.test.ts`, `tests/smoke/publish.spec.ts`.
- Acceptance: missing required section → problem list with section links, nothing published; after publish the published row equals the draft and a version exists; 11th publish keeps 10; restore puts an old version in the draft while the public row is unchanged; required-only page is 60% with specific tips; publish happy path in the browser.
- Fixes found by the smoke run: preview iframe blocked by our own CSP (`frame-src` now includes 'self'); deadlocks in the approval request, the publish copy and social links (all now by primary key); a waiting first-publish request is closed when the page goes live.
- Decisions: D52–D54.
- Screenshots reviewed: My Page with publish bar (390), member page at 390 and 1280.
- Tests: unit 277 passed, integration 117 passed.
- Verification: `pnpm typecheck` ✓ · `pnpm lint` ✓ · prettier ✓ · `pnpm db:check` ✓ · `pnpm check:imports` ✓
- Smoke test: `pnpm test:smoke` → 144 passed (3.8 min).

### Next
- 3F — Slugs and approval queue

---

## 2026-12-09 — Phase 3D: Optional section editors

### Done
- Built: page layout on My Page (drag handle or arrow keys to reorder, on/off switch per optional section, Hero first and chapter footer last fixed); editors for Gallery (photos + YouTube/Instagram, limit from settings), Who I want to meet, Testimonials (always pending until LT approval), Certificates and awards, Brochure and downloads (PDF), Questions and answers (FAQ), Social links, Payments (UPI); chapter settings decide which optional sections exist.
- Files touched: `src/server/services/page-sections.ts`, `src/server/actions/page.ts`, `src/components/editor/{sortable,layout-list,sections-optional,screens}.tsx`, `tests/unit/page-editor.test.ts`, `tests/integration/page-sections.test.ts`, `tests/smoke/sections.spec.ts`, `tests/smoke/helpers.ts`.
- Acceptance: 31st gallery item (limit 30) blocked with a message, limit follows the setting; new and edited testimonials `pending` and excluded by `approvedTestimonials` (what publish will use); reorder persists, Hero can't be placed, required sections can't hide.
- Decisions: D49 (no albums), D50 (UPI QR drawn in 3G), D51 (FAQ own block).
- Test fix: `submitAndWait` now also waits for React's post-submit update (form reset), which had raced the next fill on a busy PC; a first attempt waited for the button even after navigation and was corrected.
- Screenshots reviewed (390px): layout list, gallery, testimonials.
- Tests: unit 277 passed, integration 107 passed.
- Verification: `pnpm typecheck` ✓ · `pnpm lint` ✓ · prettier ✓ · `pnpm db:check` ✓ · `pnpm check:imports` ✓
- Smoke test: `pnpm test:smoke` → 136 passed (2.9 min).

### Next
- 3E — Draft, publish, preview, versions, completeness

---

## 2026-12-09 — Phase 3C: Core section editors

### Done
- Built: My Page section list (`/app/page`) and six editors (Hero with photo/logo/cover, Quick actions, About the business, About you, Products and services, Contact and location) with 800 ms auto-save and a Saving…/Saved indicator; rich text (bold, italic, lists, links) sanitised on the server; services add/edit/reorder/delete; LT edits the same editor under "Editing <member> as <role>", audited with before/after.
- Files touched: `src/server/services/page-editor.ts`, `src/server/actions/page.ts`, `src/components/editor/{autosave,rich-text,sections,screens}.tsx`, `src/app/(app)/app/page/**`, `src/app/(lt)/lt/members/[id]/page/**`, `src/app/(lt)/lt/members/[id]/member-actions.tsx`, `src/db/schema/profiles.ts`, `drizzle/0003_profile_qualifications.sql`, `tests/unit/page-editor.test.ts`, `tests/integration/page-editor.test.ts`, `tests/smoke/editor.spec.ts`.
- Dependency: `sanitize-html` (+ types). `pnpm audit --prod`: only the existing moderate esbuild.
- Acceptance: Hero field saved within 2 s and present after reload (smoke); `<script>` in About stripped before storage (unit, integration, smoke); LT edit shows the banner and writes `profile.section_edited` with before/after; member A saving member B's page → 403.
- Decisions: D45–D48.
- Screenshots reviewed (390px): section list, Hero, Contact.
- Tests: unit 276 passed, integration 99 passed.
- Verification: `pnpm typecheck` ✓ · `pnpm lint` ✓ · prettier ✓ · `pnpm db:check` ✓ · `pnpm check:imports` ✓
- Smoke test: `pnpm test:smoke` → 130/132; 2 earlier-phase desktop tests timed out while the PC was saturated (server responses pending), passed on `--last-failed` (3.8 s and 5.0 s) → 132/132.

### Next
- 3D — Optional section editors

---

## 2026-12-09 — Phase 3B: Media pipeline

### Done
- Built: uploads through `POST /api/media` (images → WebP variants, metadata stripped, ≤ 400 KB each, never upscaled; PDFs → byte check + ClamAV hook), private-draft serving at `/media/…`, `ImageUploader` (camera/gallery → crop with drag/pinch/zoom → alt text or decorative → upload with progress), profile photo on `/app/profile`, migration 0002 (hero image columns).
- Files touched: `src/server/services/{media,profiles}.ts`, `src/lib/{clamav,media-kinds,r2,env}.ts`, `src/app/api/media/route.ts`, `src/app/media/[...key]/route.ts`, `src/components/app/{image-uploader,avatar-editor}.tsx`, `src/app/(app)/app/profile/page.tsx`, `src/server/actions/members.ts`, `src/db/schema/profiles.ts`, `drizzle/0002_profile_hero_images.sql`, `src/middleware.ts`, `next.config.ts`, `.env.example`, `tests/unit/{media,clamav}.test.ts`, `tests/integration/media.test.ts`, `tests/smoke/media.spec.ts`.
- Acceptance: ~8 MB 4032×3024 JPEG with GPS → cover variants 640/1280/1920 + OG, each ≤ 400 KB, no EXIF (unit test reads metadata); HTML/SVG renamed .jpg → "Unsupported file"; 11 MB refused in the browser and by the server (422); Save disabled until alt text or "decorative"; avatar upload end to end in the browser.
- Decisions: D41 (uploads processed in the app, not signed URL + worker), D42 (served via /media), D43 (ClamAV in Phase 8; local skip flag), D44 (HEVC HEIC message).
- Fix: `sharp.concurrency(2)` so re-encoding doesn't starve other requests (two smoke steps timed out under load).
- Screenshots reviewed (390px): choose, crop (round guide for avatars), describe.
- Tests: unit 270 passed, integration 92 passed.
- Verification: `pnpm typecheck` ✓ · `pnpm lint` ✓ · prettier ✓ · `pnpm db:check` ✓ · `pnpm check:imports` ✓ · `pnpm audit --prod` (only existing moderate esbuild)
- Smoke test: `pnpm test:smoke` → 122/124; the 2 load timeouts fixed (thread limit + realistic waits) and their specs rerun on a fresh build → 18/18.

### Next
- 3C — Core section editors

---

## 2026-12-09 — Phase 3A: PWA app shell

### Done
- Built: web app manifest + icons (any/maskable) + Apple touch icon + 9 iPhone launch screens (`pnpm pwa:assets`), hand-written service worker with offline screen (app HTML never cached), offline banner, install prompt (Android/desktop event, iPhone instructions sheet), View Transitions (tab fade, push/back slide), large-title collapse, press states and no-bounce shell; CSP `worker-src`/`manifest-src`.
- Files touched: `src/app/manifest.ts`, `src/app/layout.tsx`, `src/app/globals.css`, `src/middleware.ts`, `src/components/app/{app-shell,pwa}.tsx`, `public/sw.js`, `public/offline.html`, `public/pwa/*`, `scripts/pwa-assets.ts`, `src/app/(lt)/lt/members/page.tsx` (action buttons wrap at 390px), `tests/smoke/pwa.spec.ts`.
- Dependency: `sharp` (already installed by Next; now direct, also needed for 3B uploads). `pnpm audit --prod`: only the existing moderate esbuild.
- Acceptance: Chrome installability check (`Page.getInstallabilityErrors`) returns no errors on `/app` (Lighthouse 12 has no PWA audit); offline navigation → offline screen, "Try again" recovers; tab bar 5 (member) / 6 (LT) at 390px, sidebar at 1280px.
- Screenshots reviewed (390px): collapsed title in app bar, offline banner, offline screen (icon fix: SW looks in all caches).
- Tests: unit 261 passed; design 8 passed.
- Verification: `pnpm typecheck` ✓ · `pnpm lint` ✓ · prettier ✓ · `pnpm check:imports` ✓
- Smoke test: `pnpm test:smoke` → 118 passed (3.3 min, 4 workers).

### Next
- 3B — Media pipeline

---

## 2026-12-09 — Phase 2D: Chapter teams and assignments (Phase 2 complete)

### Done
- Built: teams service and `/lt/teams` (order, rename, archive/restore, add team, roll over to next term), `/lt/teams/[id]` (current / upcoming / past assignments, add with Lead/Member + badge title, remove), member Teams tab (current roles from LT terms + teams, other terms), LT dashboard link.
- Files touched: `src/server/services/teams.ts`, `src/server/actions/teams.ts`, `src/app/(lt)/lt/teams/**`, `src/app/(lt)/lt/members/[id]/page.tsx`, `src/app/(lt)/lt/page.tsx`, `src/lib/format.ts` (termRange), `src/server/services/lt-terms.ts`, `src/server/services/invites.ts`, `playwright.config.ts`, `tests/unit/teams.test.ts`, `tests/integration/teams.test.ts`, `tests/integration/members.test.ts`, `tests/smoke/teams.spec.ts`.
- No migration (tables from 0C). No `teams.termEnd` job: current/past derived from dates (D35).
- Fixes (Phase 1 code): `createInvite` and `acceptInvite` deleted by `user_id` inside a transaction → gap locks → deadlocks when invites are created or accepted in parallel (seen in smoke, it hung one run for hours). Both now delete by primary key; regression test creates and accepts 10 invites at once.
- Smoke runner: 4 workers locally (6 timed out on a loaded PC); a hung run was stopped after 7 h (cause: the deadlocks above).
- Acceptance: default teams seeded; Visitor Host 1 lead + 4 members Jan–Jun 2027; one member in two teams; roll over copies with new dates, originals unchanged, repeat copies none; after ends_on not current (fixed clock); team role grants no permission (403 / `can()`).
- Tests: unit 261 passed, integration 86 passed.
- Verification: `pnpm typecheck` ✓ · `pnpm lint` ✓ · prettier ✓ · `pnpm db:check` ✓ · `pnpm check:imports` ✓
- Smoke test: `pnpm test:smoke` → 106 passed + 6 mobile timeouts under load, which passed on `--last-failed` rerun (112/112); 0 deadlocks in the log.

### Next
- Phase 2 exit: all 2A–2D criteria met except "membership dates absent from public queries", written with the public-profile service in 3B (D33). Then Phase 3 — 3A PWA app shell.

---

## 2026-12-08 — Phase 2C: Membership tracking

### Done
- Built: membership service (status per FR-MSHIP-003 from settings), Membership tab with Renew / Set expiry and history, `/lt/membership` list (30/60/90/expired/all), LT dashboard count, member Home card + renewal prompt, `membership.daily` scheduled job.
- Files touched: `src/server/services/{membership,members}.ts`, `src/server/actions/members.ts`, `src/jobs/processors/system.ts`, `src/worker.ts`, `scripts/ops.ts` (dotted job names), `src/app/(lt)/lt/members/[id]/{page,renew-form}.tsx`, `src/app/(lt)/lt/members/[id]/preview/page.tsx`, `src/app/(lt)/lt/membership/page.tsx`, `src/app/(lt)/lt/page.tsx`, `src/app/(app)/app/page.tsx`, `src/components/app/{member-home.tsx,member-status.ts}`, `src/db/seed.ts`, `tests/fixtures/users.ts`, `tests/unit/membership.test.ts`, `tests/integration/membership.test.ts`, `tests/smoke/membership.spec.ts`.
- No migration: columns and `membership_renewals` existed since 0C.
- Acceptance: +20 days → expiring_soon, −1 → expired (fixed clock); renew later → history row with previous date + renewed_by; earlier → error unless Super Admin; member sees own dates, another member's → 403; filter=30 only ≤ 30 days, ascending.
- Deferred: public "never shown" test (3B), reminders and post-grace handling (4C).
- Tests: unit 258 passed, integration 77 passed. `pnpm job:run system.membership.daily` → updated 277 rows (dev DB).
- Verification: `pnpm typecheck` ✓ · `pnpm lint` ✓ · prettier ✓ · `pnpm db:check` ✓ · `pnpm check:imports` ✓
- Smoke test: `pnpm test:smoke` → 108 passed (incl. set expiry + renew, 30-day list, member card, 403).

### Next
- 2D — Chapter teams and assignments

---

## 2026-12-08 — Phase 2B: Bulk import

### Done
- Built: `/lt/members/import` upload (CSV/XLSX) → row-by-row check report → confirm → `members.import` job on the `system` queue with progress page and final report (created, invited, skipped with reasons); CSV template; optional invites.
- Files touched: `src/server/services/member-import.ts`, `src/server/actions/members.ts`, `src/jobs/{queues.ts,processors/system.ts}`, `src/worker.ts`, `scripts/ops.ts`, `src/app/(lt)/lt/members/import/*`, `src/app/(lt)/lt/members/page.tsx`, `public/templates/member-import-template.csv`, `next.config.ts` (server action body 3 MB), `playwright.config.ts` (worker + smoke-DB guard), `tests/fixtures/xlsx.ts`, `tests/unit/member-import.test.ts`, `tests/integration/member-import.test.ts`, `tests/smoke/import.spec.ts`.
- Dependencies: `read-excel-file`, `papaparse` (dev: `fflate`, `@types/papaparse`). `pnpm audit --prod`: only the existing moderate esbuild (via drizzle-kit). exceljs tried and removed (unzipper advisory).
- Fixes: per-database BullMQ prefix; a direct `playwright test` run hit the dev DB (8 smoke members added) → Playwright now refuses non-`_smoke` databases.
- Acceptance: 30 rows with bad email + duplicate → 28 created, 2 skipped (integration); 600 rows in ~2.6 s with progress every 10 rows; both date formats parse, invalid flagged; 5-row smoke import.
- Tests: unit 250 passed, integration 71 passed.
- Verification: `pnpm typecheck` ✓ · `pnpm lint` ✓ · prettier ✓ · `pnpm db:check` ✓ · `pnpm check:imports` ✓
- Smoke test: `pnpm test:smoke` → 102 passed (incl. import + template on mobile and desktop).

### Next
- 2C — Membership tracking

---

## 2026-12-08 — Phase 2A: Member records and LT member list

### Done
- Built: add/edit member (invite on create), member list with search/filter/sort (cards on phones, table on desktop), member detail tabs, suspend/hold/deactivate/reactivate with reason, send invite / password reset, read-only "preview as member", categories (add, rename, merge). Everything audited.
- Files touched: `src/server/services/{members,categories}.ts`, `src/server/actions/members.ts`, `src/app/(lt)/lt/members/**`, `src/app/(lt)/lt/categories/**`, `src/components/app/{member-form,member-home,member-status}.tsx|ts`, `src/components/ui/pills.tsx`, `scripts/{check-imports,smoke-db,db-reset}.ts`, `scripts/smoke.sh`, `tests/integration/members.test.ts`, `tests/smoke/members.spec.ts`.
- Fixes: services no longer import `server-only` modules at the top (lazy import + `pnpm check:imports` guard); smoke runs moved to a separate `plutocms_smoke` database; Mailpit fetch retries in smoke helpers.
- Deferred: public page 410 for hidden members (3B), renewals (2C).
- Tests: unit 232 passed, integration 65 passed.
- Verification: `pnpm typecheck` ✓ · `pnpm lint` ✓ · `pnpm db:check` ✓ · `pnpm check:imports` ✓ · prettier ✓
- Smoke test: `pnpm test:smoke` → 98 passed (mobile + desktop, incl. 14 member specs), twice; dev DB untouched (269 members before and after).

### Next
- 2B — Bulk import

---

## 2026-12-08 — ✅ Phase 1 owner sign-off

### Done
- Owner signed off Phase 1 (auth and user management) after manual testing: "Phase 1 signed off, continue with phase 2".

### Next
- 2A — Member records and LT member list — `plan/phases/phase-2-members-membership-teams.md` § 2A

---

## 2026-12-08 — Phase 1E: Sessions, account lifecycle, audit base, security emails

### Done
- Built: audit service and rows for every auth event, status change, LT term change and settings change (IPs masked); login hook recording device fingerprints and emailing on new devices (first login excluded); 30-minute idle timeout for Super Admin/LT via a Redis idle clock; inactive/idle sessions ended with a reason on the login page; account lifecycle service (allowed transitions, all sessions revoked, no self-change, Super Admin protected, last active Super Admin protected); security page for members/LT (`/app/profile/security`) and Super Admin (`/admin/profile`): change password, own 2FA on/off, devices with log out one/all, change login email via a confirmation link to the new address; Profile tab.
- Files touched: `src/server/services/{audit,accounts,lt-terms}.ts`, `src/server/auth/{index,session,device,idle}.ts`, `src/server/actions/{auth,two-factor,security}.ts`, `src/server/settings/index.ts`, `src/server/email/auth-emails.ts`, `src/emails/auth.tsx`, `src/components/app/{security-panel,security-forms}.tsx`, `src/app/(app)/app/profile/{page,security/page}.tsx`, `src/app/(admin)/admin/profile/page.tsx`, `src/app/(auth)/login/page.tsx`, `tests/integration/lifecycle.test.ts`, `tests/smoke/{security.spec,helpers}.ts`, `dev/*`.
- Found and fixed: the 2FA password step creates a session that's deleted at once, which would have been audited as a login (skipped); Better Auth records the first, client-supplied X-Forwarded-For entry as the session IP (overridden with the proxy-seen IP); changing the password swaps the session cookie and the re-render dropped the form's success state (now a redirect with `?password=changed`); the last-Super-Admin count was global (now per chapter).
- Deferred: GeoIP location (D21), old-address notice on email change (D23, 4B), LT screens for suspend/reactivate and member-record status (D24, 2A).
- Tests: unit 232; integration 52 (adds: suspend revokes both sessions and blocks login, audited with before/after; reactivate restores login; only allowed transitions; members can't change status, LT can't touch a Super Admin, no self-change; only Super Admin protected; login audit with device hash and masked IP; password reset and settings change audited; idle clock).
- Smoke test: `pnpm test:smoke` → build ✓, 84/84 @smoke passed on two consecutive clean runs (mobile + desktop) (adds: log out all other devices ends the other session; suspended account stopped on next request with notice; new-device email; login/failed login/password change/logout audit keys; idle Super Admin session ends with notice; Super Admin profile shows 2FA required).

### Next
- ✅ CHECKPOINT — owner manual testing and sign-off for Phase 1 (`dev/CURRENT-STATUS.md` → What's next). Phase 2 waits for it.

---

## 2026-12-08 — Phase 1D: 2FA, rate limits, lockout and honeypots

### Done
- Owner asked for a way to disable 2FA, from the Super Admin: built as the "Require two-step verification for LT and Super Admin" switch on `/admin` (default on, confirmation when turning off); FR-AUTH-007 and FR-SET-007 updated.
- Built: TOTP 2FA via Better Auth (`twoFactor` plugin: authenticator app, 10 recovery codes, emailed code as backup); `/login/2fa` challenge; `/login/2fa/setup` enrolment (password → QR + save recovery codes → verify); forced enrolment for LT/Super Admin while required (no permissions, all pages redirect to setup); email-code and magic-link login refused for 2FA accounts; Redis rate limiter and lockout (5 failures → 15 minutes, keyed on the typed identifier, also for unknown accounts); per-IP and per-email limits on login, codes, links and resets; honeypots on public auth forms; fixtures with real 2FA.
- Files touched: `src/server/auth/{index,actor,redirect,session,login-guard}.ts`, `src/server/rbac/permissions.ts`, `src/server/actions/{auth,two-factor,settings}.ts`, `src/server/settings/{index,defaults}.ts`, `src/lib/{rate-limit,honeypot}.ts`, `src/components/app/{honeypot,two-factor-setting}.tsx`, `src/app/(auth)/login/2fa/{page,challenge-form}.tsx`, `src/app/(auth)/login/2fa/setup/{page,setup-wizard}.tsx`, `src/app/(auth)/{login/code-form,forgot-password/forgot-form}.tsx`, `src/app/(admin)/admin/page.tsx`, `src/db/seed.ts`, `scripts/seed.ts`, `tests/fixtures/{users,totp}.ts`, `tests/integration/{two-factor,auth,db,lt-terms}.test.ts`, `tests/unit/*`, `tests/smoke/{helpers,auth.spec,two-factor.spec,auth-flows.spec,lt-terms.spec}.ts`, `playwright.config.ts`, `tsconfig.json`, `requirements/01`, `requirements/11`, phase-1 spec, `CLAUDE.md`, `dev/*`.
- Found and fixed: Better Auth adds 2FA only to password sign-in, so email codes/magic links would have bypassed it (blocked at the session hook); the first-hop X-Forwarded-For was client-controlled (now last hop only); after turning 2FA on, the session cookie swap re-rendered the setup page and sent people away before they saw their recovery codes (codes now shown and confirmed before turning 2FA on, then a direct redirect); 30 logins/IP was too low for a chapter on one Wi-Fi (now 100); tests clicked again while the previous attempt was still in flight (now wait for each request), and repeated runs tripped their own lockouts and limits (per-run client IP, counters cleared for fixtures, unique emails).
- Tests: unit 232; integration 45 (password alone → no session; TOTP → session; recovery code once; email code can't skip 2FA; forced enrolment + switch off; plain member never forced; full enrolment via API; lockout after 5 incl. unknown/case-insensitive; 4th code request blocked; reset kills both real signed sessions); design 8.
- Verification: typecheck ✓ lint ✓ prettier ✓ db:check ✓ · audit 1 moderate (D4) · screenshots of `/login/2fa` and the setup screen reviewed.
- Smoke test: `pnpm test:smoke` → build ✓, 72/72 @smoke passed twice in a row (adds: President password → wrong code refused → right code → `/lt`; Secretary without 2FA forced to setup on every page; member turns on 2FA end to end and the next login asks for the code; Super Admin sees the switch; 6th wrong password shows the lockout message).

### Next
- 1E — Sessions, account lifecycle, audit base, security emails — `plan/phases/phase-1-auth-user-management.md` § 1E

---

## 2026-12-08 — Planning: owner decisions (no Cloudflare Turnstile, no alumni, SSD Nodes, /members)

### Done
- Owner decisions: no Cloudflare Turnstile (bot protection = lockout + rate limits + honeypots; FR-AUTH-013, FR-NOTIF-001, FR-SET-010, NFR-SEC-008 rewritten); member who leaves is deactivated with data kept and reactivated on rejoining, **no alumni status** (FR-MEM-005, FR-MSHIP-003/009; enum values removed by data-safe migration `drizzle/0001_remove_alumni_status.sql`, which also deletes the old `captchaOnPublicForms` setting); hosting on an SSD Nodes VPS (plan/09, phase 8); public directory stays at **`/members`** (FR-CHAP-003/004 and plan updated; `/directory` → 301). Recommendations not changed by the owner recorded as accepted (Q2, Q4, Q5, Q8, Q10, Q11, A1, D7).
- Code: Turnstile env vars and `challenges.cloudflare.com` removed from env schema and CSP; `StatusPill` variant `alumni` → `ended`; settings default `captchaOnPublicForms` → `publicFormLimitPerHour`.
- New open questions with recommendations: Q15 (does "no Cloudflare" also mean no CDN and no R2?), Q16 (SSD Nodes data centre).
- Tests: unit 232 · integration 36 (fresh DB built from migrations 0000 + 0001) · smoke 62/62 · db:check ✓.

### Next
- 1D — 2FA, rate limits, lockout and honeypots — `plan/phases/phase-1-auth-user-management.md` § 1D

---

## 2026-12-08 — Phase 1C: RBAC and LT terms

### Done
- Owner confirmed Q1 (all four LT roles edit every member) and Q9 (combined Secretary-Treasurer = two terms), and asked for a recommended answer on every open question (open-decisions table rebuilt with a "Recommended answer" + "Why" column).
- Built: permission layer (26 keys, role map from requirements/14, ownership rule for `*.own` keys, setting-dependent `chapter_home.edit`, `requirePermission`, `ForbiddenError`, self-approval guard); LT terms service (President/Super Admin only, one holder per role at a time, a person may hold two roles, end = access stops today, future terms cancelled, badge text like "President · Jan–Jun 2027"); `/lt/terms` screen with add-term sheet and end/cancel confirmations; LT dashboard link shown only to those allowed.
- Files touched: `src/server/rbac/{permissions,require}.ts`, `src/server/auth/session.ts`, `src/server/services/lt-terms.ts`, `src/server/actions/lt-terms.ts`, `src/app/(lt)/lt/terms/{page,term-controls}.tsx`, `src/app/(lt)/lt/page.tsx`, `tests/unit/permission-matrix.test.ts`, `tests/integration/{lt-terms,db}.test.ts`, `tests/smoke/{lt-terms.spec,auth-flows.spec,helpers}.ts`, `plan/01-architecture.md` (services re-check permissions), `dev/*`.
- Found and fixed (tests): mobile and desktop smoke runs requested OTPs for the same account in parallel and read each other's codes → per-project accounts + subject-filtered Mailpit search; a sidebar-hidden name matched first on phones → locators scoped to `<main>`; an older test counted suspended members across all test chapters → scoped to its chapter; CLI-spawning invite tests hit the 30 s limit under full parallel load → `test.slow()` and stderr surfaced on failure.
- Deferred: audit rows for term changes (1E, D16).
- Tests: unit 232 passed (182-case permission matrix + setting/ownership/combined-role cases); integration 36 passed (Secretary → Forbidden, President and Super Admin → created; overlap refused; two roles for one person; ending the President's term → no /lt access, /app still works, home `/app`; future term cancelled; VP loses `chapter_home.edit` when the setting is President-only; self-approval blocked); design 8 passed.
- Verification: typecheck ✓ lint ✓ prettier ✓ db:check ✓ · screenshots of `/lt/terms` and the add-term sheet at 390px reviewed.
- Smoke test: `pnpm test:smoke` → build ✓, 62/62 @smoke passed twice in a row (adds: President reaches `/lt/terms` from the dashboard and sees the team; clashing President term refused with a clear message; Secretary and Member → 403).

### Next
- 1D — 2FA, rate limits, lockout and Turnstile — `plan/phases/phase-1-auth-user-management.md` § 1D

---

## 2026-12-08 — Phase 1B: Invites, password reset, OTP and magic link

### Done
- Built: invite service (hashed single-use 7-day tokens, replace-on-reinvite, atomic accept that sets the password, activates and verifies the email) and `pnpm user:invite`; Better Auth email OTP (6 digits, 10 min, single use) and magic link (15 min) with sign-up disabled; forgot/reset password (30-minute single-use link, revokes every session); emails only for active accounts; password rules (length from settings, common-password list, sequences, email-based); branded React Email templates with plain-text parts; login Password · Email code tabs with a 6-box code input and a magic-link option; invite, forgot and reset screens in the app design with live password checklist.
- Files touched: `src/server/services/{invites,members,chapters}.ts`, `src/server/chapter.ts`, `src/server/auth/{index,password-policy}.ts`, `src/server/settings/index.ts`, `src/server/email/auth-emails.ts`, `src/emails/{layout,auth}.tsx`, `src/server/actions/auth.ts`, `src/app/api/auth/[...all]/route.ts`, `src/app/(auth)/{login,forgot-password,reset-password/[token],invite/[token]}/*`, `src/components/app/{auth-frame,otp-input,password-fields}.tsx`, `scripts/ops.ts`, `tsconfig.scripts.json`, `package.json`, `eslint.config.mjs`, `vitest*.config.ts`, `tests/integration/{setup.ts,auth-flows.test.ts,auth.test.ts}`, `tests/unit/password-policy.test.ts`, `tests/smoke/{helpers.ts,auth-flows.spec.ts}`, `CLAUDE.md`, `dev/*`.
- Found and fixed: the `user:invite` script imported a `server-only` module (split DB lookup into `services/chapters.ts`); argument offset in the script; JSX in emails failed under tsx/Vitest because Next.js forces `jsx: preserve` (scripts tsconfig + Vitest oxc option); `@react-email/components` is deprecated and `react-email` would add a dev server and socket.io to runtime deps (render-only package + own layout); integration tests now point `DATABASE_URL` at the test DB so app code (`getDb`, `getAuth`) can't touch dev data.
- Deferred: emails via queue + log + suppression (4B, D12); editable template copy (6A, D13); rate limits and Turnstile on OTP/reset (1D); DPDP consent at onboarding (7A).
- Tests: unit 44 passed (password policy); integration 26 passed (invite hash/accept/used/expired 8 days/replace/unknown; reset revokes both sessions and works once; OTP valid then reused rejected, 11-minute code rejected, suspended user rejected even with a valid code); design 8 passed.
- Verification: `pnpm user:invite` → email in Mailpit with HTML + plain text and the invite link · typecheck ✓ lint ✓ prettier ✓ db:check ✓ · audit 1 moderate (D4) · screenshots of email-code steps and invite page reviewed.
- Smoke test: `pnpm test:smoke` → build ✓, 54/54 @smoke passed (mobile + desktop), driven by real emails read from Mailpit: invite → link → weak password rejected → set password → `/app` → link then "already used"; 8-day-old invite → "expired"; email code → `/app`; magic link → `/app`; forgot → reset → log in with new password; unknown email gets the same forgot-password answer.

### Next
- 1C — RBAC and LT terms — `plan/phases/phase-1-auth-user-management.md` § 1C

---

## 2026-12-08 — Phase 1A: Password login, sessions, role redirect

### Done
- Built: Better Auth (Drizzle adapter, Argon2id, sign-up disabled, DB sessions, HttpOnly/SameSite=Lax cookie, Secure on HTTPS, active-only session hook); actor resolution from DB per request (Super Admin flag, LT roles from today's terms in IST, member record); role landing `/admin` / `/lt` / `/app` with safe `?next=` deep links; email or mobile (+91 local formats) + password login with one generic error and equalised timing; logout; area layouts with server-side guards (guest → `/login?next=…`, wrong role → 403 page); login screen in the app design (brand band + sheet card, show/hide password); dashboard shells inside `AppShell` with per-role tabs; fixture credentials.
- Files touched: `src/server/auth/{index,password,actor,redirect,session}.ts`, `src/server/chapter.ts`, `src/server/actions/auth.ts`, `src/app/(auth)/login/{page,login-form}.tsx`, `src/app/forbidden.tsx`, `src/app/{(app),(lt),(admin)}/layout.tsx` + dashboard pages, `src/components/app/{nav.ts,logout-button.tsx}`, `src/components/ui/icon.tsx` (eyeOff), `src/middleware.ts` (x-pathname), `src/lib/env.ts` (TRUSTED_ORIGINS), `next.config.ts` (authInterrupts), `src/db/seed.ts`, `scripts/seed.ts`, `tests/fixtures/users.ts`, `tests/stubs/server-only.ts`, `vitest*.config.ts`, `playwright.config.ts`, tests, `package.json` (dev/start on :3005), `.env.example`, `CLAUDE.md`, `dev/*`.
- Found and fixed: Better Auth refuses to start when a required user column is unknown to it (`chapter_id`) → declared as a non-input additional field; Next.js's hidden route announcer is also `role=alert` (tests target our message); seed tried to give the same fixture mobile to users in two test chapters (mobile is unique system-wide) → seed skips a taken mobile; an integration summary showed "6 skipped" that was really this failure, caught by re-running verbosely.
- Deferred: OTP/magic link/invites/reset (1B), RBAC matrix + `requirePermission` (1C), 2FA/rate limits/lockout/Turnstile (1D), admin/LT 30-minute idle timeout + audit + security emails (1E, D9).
- Tests: unit 30 passed; integration 17 passed (roles → dashboards, term ended yesterday → LT access gone but still a member, last day of term still counts, suspended = logged out, Argon2id hash params, chapter by host + fallback); design 8 passed.
- Verification: typecheck ✓ lint ✓ prettier ✓ db:check ✓ · audit 1 moderate (D4) · screenshots of `/login` at 390/1280 and `/lt` at 390 reviewed.
- Smoke test: `pnpm test:smoke` → build ✓, 42/42 @smoke passed (mobile + desktop): Super Admin → `/admin`, President → `/lt`, Member → `/app`; session cookie HttpOnly + SameSite=Lax; mobile-number login; wrong password and unknown email show the same message; suspended member can't log in; guest `/lt` → `/login?next=%2Flt` → back to `/lt`; member `/lt` → 403 page; logout ends the session.

### Next
- 1B — Invites, password reset, OTP and magic link — `plan/phases/phase-1-auth-user-management.md` § 1B

---

## 2026-12-08 — Planning: local-only development, deployment moved to Phase 8

### Done
- Owner decision: everything is developed and tested locally; no commits until development is complete; deployment and migration are planned at the end.
- Plan changes: 0E (CI/CD, staging, monitoring) removed from Phase 0 → Phase 0 complete; Phase 7 is now "Local hardening and acceptance" (7A security/backup/restore locally, 7B end-to-end acceptance + owner sign-off); new `plan/phases/phase-8-deployment-migration.md` (outline: 8A repo + CI and first commit, 8B staging + monitoring, 8C production infrastructure + data migration + live-only checks, 8D pilot, 8E rollout). Live-URL checks moved to 8C (Rich Results on a live page, WebPageTest Mumbai, Cloudflare cache hits, PWA install on phones, Search Console). Phase 1 checkpoint is now a local test (PC + phone over Wi-Fi, emails in Mailpit).
- Files touched: `CLAUDE.md` (Local-only development section), `plan/00`, `plan/09`, `plan/10`, phase-0, phase-1, phase-3, phase-6, phase-7 (rewritten), phase-8 (new), `dev/*`.
- Smoke test: n/a (plan only).

### Next
- 1A — Password login, sessions, role redirect — `plan/phases/phase-1-auth-user-management.md` § 1A

---

## 2026-12-08 — Phase 0D: Runtime services

### Done
- Built: local services without Docker (Redis 8.8 for Windows, Mailpit 1.34 via winget, SeaweedFS 4.57 as the S3/R2 stand-in after dl.min.io returned 410) with `scripts/services.ps1`; Zod env validation at boot; Redis client; BullMQ queues (email, media, revalidate, system) and worker process; S3 client with signed upload URLs; mailer (SMTP→Mailpit locally, SES in production); `/api/health`; CSP + security headers middleware; dynamic 404 page; `job:run`, `mail:test`, `storage:init` commands.
- Files touched: `src/lib/{env,redis,r2,mailer}.ts`, `src/instrumentation.ts`, `src/jobs/{queues.ts,processors/system.ts}`, `src/worker.ts`, `src/middleware.ts`, `src/app/api/health/route.ts`, `src/app/not-found.tsx`, `src/app/{(auth),(app),(lt),(admin)}/layout.tsx`, `scripts/{services.ps1,ops.ts}`, `tests/integration/runtime.test.ts`, `tests/smoke/{runtime.spec.ts,routes.ts}`, `package.json`, `pnpm-workspace.yaml`, `.env.example`, `.env.local` (generated auth secret), `.gitignore`, `.prettierignore`, `eslint.config.mjs`, `CLAUDE.md`, `README.md`, `plan/05`, `plan/09`, phase-0 spec, `dev/*`.
- Found and fixed: (1) AWS SDK signs a CRC32 of an empty body into presigned PUT URLs → every real browser upload fails with BadDigest (would have hit R2 in production too) → `requestChecksumCalculation: 'WHEN_REQUIRED'`; (2) BullMQ never closes connections it is given, so `job:run` hung after finishing → connections closed explicitly (script and tests); (3) the pre-built 404 rendered blank under the strict nonce CSP (scripts blocked) → per-request `not-found.tsx`, guarded by a smoke route; (4) PowerShell 5.1 writes UTF-8 with BOM, which SeaweedFS rejects → BOM-free write.
- Deferred: processors for email (4B), media (3B), revalidate (6C); CSP hashes/SRI for public pages (D6, 6D).
- Tests: unit 15 passed; integration 11 passed (adds: worker processes a job, signed upload lands in S3, tampered signature → 403, email arrives in Mailpit); design 8 passed.
- Verification: `pnpm job:run system.ping` → worker log `system.ping 3 processed`, command exits 0 · `pnpm mail:test` → message in Mailpit · `GET /api/health` 200 `{db: ok, redis: ok}` → Redis stopped → 503 `redis: down` in 1.5 s → Redis restarted → 200 without app restart · headers on `/` and `/app` include CSP, nosniff, Referrer-Policy; `/app` nonce changes per request · typecheck ✓ lint ✓ prettier ✓ db:check ✓ · audit: 1 moderate dev-tooling (D4).
- Smoke test: `pnpm test:smoke` → build ✓, 24/24 @smoke passed (routes incl. 404s, health, security headers, per-request nonce; mobile + desktop).

### Next
- 0E — CI/CD, staging, monitoring — `plan/phases/phase-0-foundation.md` § 0E (needs repo, domain, hosting)

---

## 2026-12-08 — Phase 0C: Database and schema

### Done
- Built: Drizzle schema for all 32 tables in plan/02 (Better Auth tables matched to better-auth 1.7's own field list, read from the installed package), initial migration applied to XAMPP MariaDB `plutocms`; mysql2 pool (utf8mb4, UTC, DATE strings); idempotent seeds (chapter, Super Admin, 6 categories, 8 default teams, 59 settings rows, 15 email templates; test roster: Super Admin, 4 LT with terms, 7 members incl. published/draft/suspended); `db:generate`, `db:migrate`, `db:check`, `db:studio`, `db:seed`, `db:seed:test`, `test:int` scripts; IST date and phone helpers; UI strings file.
- Files touched: `src/db/schema/*` (15 files), `src/db/index.ts`, `src/db/seed.ts`, `drizzle.config.ts`, `drizzle/0000_init.sql` + meta, `scripts/seed.ts`, `scripts/db-check.mjs`, `src/server/settings/defaults.ts`, `src/emails/template-defaults.ts`, `src/lib/format.ts`, `src/lib/strings/en.ts`, `tests/integration/{setup.ts,db.test.ts}`, `tests/unit/format.test.ts`, `tests/fixtures/users.ts`, `vitest.int.config.ts`, `package.json`, `pnpm-workspace.yaml` (allowBuilds esbuild), `.env.example`, `.gitignore`, `.prettierignore`, `plan/02`, `dev/*`.
- Found and fixed: Drizzle's json column relies on the driver, which gets strings from MariaDB → custom `json()` helper; drizzle-kit mishandles absolute `--out` paths and exits 0 on that error, so the first `db:check` passed with real drift. Rewritten to use a relative temp dir and treat error output as failure; verified it fails (exit 1) on an added column and passes when clean.
- Deferred: passwords for seeded users (1A, D5); 1 moderate dev-tooling audit finding (D4).
- Tests: unit 15 passed; integration 7 passed (all tables, utf8mb4 + unique `(chapter_id, slug)`, Gujarati/Hindi/emoji round-trip, JSON as objects, DATE without time-zone shift, seed idempotent, seeded defaults/roster).
- Verification: `pnpm typecheck` ✓ · `pnpm lint` ✓ · `prettier --check` ✓ · `pnpm db:check` ✓ · `pnpm db:seed` twice → no duplicates ✓ · `SHOW CREATE TABLE members` → `utf8mb4_unicode_ci`, `members_chapter_slug_uq` ✓.
- Smoke test: `pnpm test:smoke` → build ✓, 14/14 @smoke passed.

### Next
- 0D — Runtime services — `plan/phases/phase-0-foundation.md` § 0D

---

## 2026-12-08 — Phase 0B: Design system

### Done
- Built: Tailwind CSS v4 with tokens from the template (`src/app/globals.css` `@theme`); Plus Jakarta Sans + Noto Sans Devanagari via `next/font`; icon component generated from `html/js/icons.js` (54 template icons + 10 app icons); shared primitives, app-shell components (AppShell, AppBar, AppPage, BottomTabBar, Sidebar), MembershipCard, CompletenessMeter, SectionHead; `/dev/design` gallery and `/dev/design/shell` live shell preview (404 in production).
- Files touched: `postcss.config.mjs`, `src/app/globals.css`, `src/app/layout.tsx`, `src/lib/cn.ts`, `src/components/ui/*` (11 files), `src/components/app/*` (3), `src/components/site/section-head.tsx`, `src/app/dev/design/{page,interactive}.tsx`, `src/app/dev/design/shell/page.tsx`, `public/brand/logo.png`, `tests/design/{design.spec,warmup}.ts`, `tests/smoke/{routes,routes.spec}.ts`, `playwright.config.ts` (DESIGN mode), `package.json` (`test:design`, typecheck runs `next typegen`), `pnpm-workspace.yaml` (postcss override, shellEmulator), `next.config.ts` (devIndicators off), `design.md`, `requirements/05` (reserved `dev`), `dev/*`.
- Fixed along the way: grid column overflow on phones (rule added to design.md); skeleton `aria-label` on a plain div (axe); dialogs had no accessible name (now `aria-labelledby`/`aria-describedby`); `pnpm audit` 2 high + 2 moderate in Next's pinned postcss → override `postcss >=8.5.23`, audit clean.
- Deferred: shadcn/ui (D1), swipe-to-close sheets (D3, 3A), data-bound site and editor components (built in 3A–3G/5A).
- Tests: unit 1 passed; design 8 passed (axe 0 serious/critical on both pages, no horizontal scroll at 360/390/1280, tab bar ↔ sidebar at 1024px, sheet focus + Esc).
- Verification: `pnpm typecheck` ✓ · `pnpm lint` ✓ · `prettier --check` ✓ · no hex/rgb colours in `src/components` ✓ · `pnpm audit --prod` clean.
- Smoke test: `pnpm test:smoke` → build ✓, 14/14 @smoke passed (5 routes 200 + `/dev/design`, `/dev/design/shell` 404, mobile + desktop, no console errors).

### Next
- 0C — Database and schema — `plan/phases/phase-0-foundation.md` § 0C

---

## 2026-12-08 — Planning: local database on XAMPP

### Done
- Owner decision: use the installed XAMPP database (MariaDB 10.4.32, `E:\xampp`) instead of Docker MySQL. Probe: utf8mb4 OK, `utf8mb4_0900_ai_ci` missing, JSON stored as LONGTEXT + `json_valid`, `ON DUPLICATE KEY UPDATE … VALUES()` works. Created database `plutocms` (`utf8mb4_unicode_ci`).
- Files touched: `CLAUDE.md` (stack + local environment), `plan/00`, `plan/02` (collation + new Compatibility section), `plan/09`, phase-0 (0A/0C/0D), `requirements/00`, `README.md`, `.env.example`, `docker-compose.yml`, `dev/CURRENT-STATUS.md`.
- Smoke test: n/a (docs and config only).

### Next
- 0B — Design system

---

## 2026-12-08 — Phase 0A: Repo scaffold

### Done
- Built: `git init` (branch `main`, no commits); Next.js 15.5.29 + React 19 + TypeScript 5.9 strict (TS 7 was pulled by default, pinned back to 5 for Next/typescript-eslint support); route groups `(public)`, `(auth)`, `(app)`, `(lt)`, `(admin)`, `api` with placeholder pages; ESLint flat config (next core-web-vitals + typescript-eslint strict), Prettier, Husky + lint-staged; Vitest; Playwright (mobile 390 / desktop 1280); smoke script; docker-compose (MySQL 8.4 utf8mb4, Redis 7, Mailpit, MinIO, all with healthchecks); `.env.example`; README.
- Files touched: `package.json`, `pnpm-lock.yaml`, `next.config.ts`, `tsconfig.json`, `eslint.config.mjs`, `.prettierrc.json`, `.prettierignore`, `.gitignore`, `.husky/pre-commit`, `vitest.config.ts`, `playwright.config.ts`, `scripts/smoke.sh`, `tests/smoke/routes.ts`, `tests/smoke/routes.spec.ts`, `tests/unit/smoke-routes.test.ts`, `src/app/layout.tsx`, 5 placeholder pages, `docker-compose.yml`, `.env.example`, `README.md`, `CLAUDE.md` (local environment rules), `dev/*`.
- Deferred: `docker compose up -d` health check: Docker not installed; owner said continue without it (E1 in CURRENT-STATUS). Other `src/` folders (server, db, jobs …) are created by the sub-phases that fill them.
- Note: another app holds `:3000` on this machine; smoke server runs on `:3100`, dev checks on `:3101`.
- Tests: unit 1 passed.
- Verification: `pnpm install` ✓ · `pnpm typecheck` ✓ · `pnpm lint` ✓ · `next dev -p 3101` → `/`, `/login`, `/app`, `/lt`, `/admin` all 200.
- Smoke test: `pnpm test:smoke` → build ✓, server boots on :3100, 10/10 @smoke passed (5 routes × mobile + desktop, status 200, no console errors).

### Next
- 0B — Design system — `plan/phases/phase-0-foundation.md` § 0B

---

## 2026-12-08 — Planning: template review and app-experience plan

### Done
- Built: full read of the docs and the owner's HTML template (`html/`). Owner confirmed: the template is for the public website only; the logged-in panel has no HTML and must feel like a native app on mobile.
- Files touched: `design.md` (rewritten: shared tokens from the template, public vs app surfaces); new `plan/11-app-experience.md` (native-feel checklist, shell anatomy, tabs per role, screen specs, sequencing); `requirements/04` FR-APP-001 theme colour → `#0B4A6B`, FR-APP-002 references the app plan; `requirements/05` FR-SLUG-003 reserved `leadership`, `gallery`, `chapter`; `requirements/06`; `plan/00`, `01`, `07`, `10`; phase 0 (0B adds app-shell components), phase 1 (1A dashboards inside real `AppShell`), phase 3 (3A becomes the PWA layer), phase 5 (template path); `dev/` files.
- Deferred: Q9–Q13, A1–A2 added to open decisions (owner input).
- Smoke test: n/a (no code yet).

### Next
- 0A — Repo scaffold — `plan/phases/phase-0-foundation.md` § 0A (needs `git init`)

---

## 2026-12-08 — Planning: scaffold review

### Done
- Built: review pass over the scaffold against the planning conversation.
- Files touched: phase-5, phase-6, phase-7 specs (added missing "Key technical decisions" to 5C, 5E, 6B, 6C, 6D, 7A, 7B, 7C); `requirements/03` FR-SITE-013 and `design.md` (member pages follow the chapter website look); `requirements/11` FR-SET-015 (Super Admin dashboard) + 6A; `requirements/13` NFR-SEC-012 (anti-scraping) + 5B; `plan/02` users notification and consent columns.
- Deferred: none.
- Smoke test: n/a (no code yet).

### Next
- 0A — Repo scaffold — `plan/phases/phase-0-foundation.md` § 0A

---

## 2026-12-08 — Planning: development scaffolding set up

### Done
- Built: planning and tracking docs only (no application code).
- Files touched: `CLAUDE.md`, `design.md`, `requirements/00–14`, `plan/00–10`, `plan/phases/phase-0…7`, `dev/PROGRESS.md`, `dev/CURRENT-STATUS.md`, `dev/SESSION-LOG.md`.
- Deferred: open questions Q1–Q8 (see `dev/CURRENT-STATUS.md`), owner's chapter HTML template to be added before 0B.
- Tests: n/a.
- Smoke test: n/a (no code yet).
- Manual E2E: n/a.

### Next
- 0A — Repo scaffold — `plan/phases/phase-0-foundation.md` § 0A
