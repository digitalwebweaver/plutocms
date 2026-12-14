# Current Status (read this first)

**Last updated:** 2026-12-10 (7A)
**Current phase:** Phase 7 — Launch readiness (local)
**Current sub-phase:** 7A ✅ (2026-12-10). Next: 7B end-to-end acceptance, then the owner sign-off checkpoint.

**Working mode (owner decision 2026-12-08):** all development is local; no commits until development is complete (Phase 7 sign-off); deployment and migration are Phase 8, planned at the end.

## Where things stand

- Planning scaffolding created: `CLAUDE.md`, `design.md`, `requirements/` (00–14), `plan/` (00–10), `plan/phases/` (phase 0–7), `dev/`.
- **0A done:** Next.js 15.5 + React 19 + TypeScript 5.9 (strict) scaffold, git repo (`main`, nothing committed yet).
  - Key files: `package.json`, `next.config.ts` (standalone, typedRoutes), `tsconfig.json` (`@/*`), `eslint.config.mjs` (next + typescript-eslint strict), `.prettierrc.json`, `.husky/pre-commit` (lint-staged), `vitest.config.ts`, `playwright.config.ts` (mobile 390 / desktop 1280, server on :3100), `tests/smoke/routes.ts` + `routes.spec.ts`, `scripts/smoke.sh`, `docker-compose.yml`, `.env.example`, `README.md`.
  - Routes: `src/app/(public)/page.tsx` `/`, `(auth)/login`, `(app)/app`, `(lt)/lt`, `(admin)/admin` (placeholder headings); `src/app/api/` empty until 0D.
- **0B done:** design system.
  - Tokens: `src/app/globals.css` (Tailwind v4 `@theme`, template navy/gold, shadows, motion, `nav` 900px breakpoint); fonts in `src/app/layout.tsx` (Plus Jakarta Sans, Noto Sans Devanagari via `next/font`).
  - Components: `src/components/ui/*` (icon, button, field, controls, pills, card, feedback, overlay, toast, stack-table, list-group), `src/components/app/*` (app-shell, membership-card, completeness-meter), `src/components/site/section-head.tsx`; `src/lib/cn.ts`; logo at `public/brand/logo.png`.
  - Gallery: `/dev/design` and `/dev/design/shell` (real AppShell: tab bar < 1024px, sidebar ≥ 1024px); both 404 in production.
  - Tests: `pnpm test:design` (dev server on :3101; axe, no horizontal scroll at 360/390/1280, shell switch, sheet focus/Esc, screenshots in `test-results/`).
- **0C done:** database and schema on XAMPP MariaDB.
  - Schema: `src/db/schema/*.ts` (13 domain files + `_shared.ts` helpers, 32 tables); migration `drizzle/0000_init.sql`; `drizzle.config.ts`; `src/db/index.ts` (`createDb`, `getDb`, mysql2 pool: utf8mb4, UTC, DATE as strings).
  - Seeds: `src/db/seed.ts` (`seedBase`, `seedTest`, idempotent), `scripts/seed.ts`; defaults in `src/server/settings/defaults.ts` (59 settings rows) and `src/emails/template-defaults.ts` (15 templates); fixtures in `tests/fixtures/users.ts` (no passwords until 1A).
  - Helpers: `src/lib/format.ts` (IST dates, +91 phones), `src/lib/strings/en.ts`.
  - Tests: `pnpm test:int` (recreates `plutocms_test`, runs migrations; tables, utf8mb4, Gujarati/emoji, JSON objects, DATE strings, seed idempotency).
  - Dev DB `plutocms` is migrated and seeded with test fixtures.
- **0D done:** runtime services.
  - Local services (no Docker): `scripts/services.ps1` → Redis 8.8 (winget), Mailpit (winget), SeaweedFS 4.57 (`.tools/weed.exe`, MD5-verified GitHub release); data in `.data/`.
  - Code: `src/lib/env.ts` (Zod, validated at boot in `src/instrumentation.ts`), `src/lib/redis.ts`, `src/jobs/queues.ts` (email, media, revalidate, system; 3 attempts, exponential backoff), `src/jobs/processors/system.ts`, `src/worker.ts`, `src/lib/r2.ts` (S3 client, signed PUT URLs, `ensureBucket`), `src/lib/mailer.ts` (SMTP locally, SES in production), `src/app/api/health/route.ts`, `src/middleware.ts` (CSP + security headers), `src/app/not-found.tsx` (dynamic 404), `(auth)/(app)/(lt)/(admin)/layout.tsx` (force-dynamic).
  - Commands: `pnpm services:*`, `worker:dev`, `job:run`, `mail:test`, `storage:init`.
- **1A done:** password login, sessions, role redirect.
  - Auth: `src/server/auth/index.ts` (Better Auth 1.7 + Drizzle adapter, Argon2id via `@node-rs/argon2`, sign-up disabled, DB sessions 30 days rolling, cookie `cms.session_token` HttpOnly + SameSite=Lax, Secure on HTTPS, session-create hook allows only `active` users; HTTP handler `/api/auth/*` not mounted yet), `password.ts`, `actor.ts` (`getActor`, `canEnter`, `roleHome`, `roleLabel`; LT roles from terms active today in IST), `redirect.ts` (`safeNext`, open-redirect safe), `session.ts` (`getSession`, `getCurrentActor`, `requireActor`, `requireArea`), `src/server/chapter.ts` (`getChapter` by host, single-chapter fallback).
  - Actions: `src/server/actions/auth.ts` (`loginAction` email or mobile + password, generic error + timing-equalised; `logoutAction`).
  - UI: `/login` (`src/app/(auth)/login/`), `src/app/forbidden.tsx` (403 via `experimental.authInterrupts`), area layouts `(app)`, `(lt)`, `(admin)` with `AppShell` + role tabs (`src/components/app/nav.ts`), dashboard shells `/app`, `/lt`, `/admin`, `LogoutButton`.
  - Seeds: fixture accounts get Argon2id credentials (`FIXTURE_PASSWORD`); optional `SUPER_ADMIN_PASSWORD` activates the Super Admin.
- **1B done:** invites, password reset, email code, magic link.
  - Services: `src/server/services/invites.ts` (`createInvite` SHA-256 hashed, 7 days, replaces pending; `sendInvite`; `checkInvite`; `acceptInvite` claims atomically, sets credential, activates, verifies email), `members.ts` (`createMember` minimal: user invited + member + draft profile; 2A extends), `chapters.ts` (`findChapterForHost`, no server-only).
  - Better Auth: `emailOTP` (6 digits, 10 min, 3 attempts) and `magicLink` (15 min) plugins with sign-up disabled; reset link 30 min, revokes all sessions; emails only to active accounts; handler mounted at `/api/auth/[...all]`.
  - Password rules: `src/server/auth/password-policy.ts` (min length from settings `security.passwordMinLength`, common list, sequences/repeats, email-based); settings reader `src/server/settings/index.ts` (`getSetting`).
  - Emails: `src/emails/{layout,auth}.tsx` (invite, reset, OTP, magic link; HTML + plain text) via `@react-email/render`; `src/server/email/auth-emails.ts`.
  - UI: `/login` Password · Email code tabs (`login-panel`, `code-form`, `OtpInput`), `/forgot-password`, `/reset-password/[token]`, `/invite/[token]` (valid / used / expired / invalid states), `AuthFrame`, `PasswordFields`.
  - Command: `pnpm user:invite`.
- **1C done:** RBAC and LT terms.
  - `src/server/rbac/permissions.ts` (26 keys from requirements/14, role → permission map, `*.own` → `*.any` ownership rule, `can()`), `src/server/rbac/require.ts` (`requirePermission`, `hasPermission` with the chapter-home editors setting, `ForbiddenError`, `assertNotSelf` for ROLE-008), `requirePagePermission` in `src/server/auth/session.ts`.
  - `src/server/services/lt-terms.ts` (`listTerms`, `eligibleMembers`, `createTerm` with one holder per role at a time, `endTerm` = access stops today / cancels future terms, `currentLtBadges`, `termRange`), `src/server/actions/lt-terms.ts`.
  - UI: `/lt/terms` (current team slots, upcoming, past; add-term bottom sheet; end/cancel with confirmation), link from the LT dashboard for President/Super Admin.
- **1D done:** 2FA, lockout, rate limits, honeypots.
  - Better Auth `twoFactor` plugin (TOTP, 10 recovery codes, emailed code as backup); passwordless sign-ins refused for 2FA accounts in the session-create hook (Better Auth only adds 2FA to password sign-in) and no codes/links sent to them.
  - Required enrolment: `Actor.mfaSetupRequired` (LT/Super Admin without 2FA while `access.ltTwoFactorRequired` is on) → no permissions, every page redirects to `/login/2fa/setup`. **Super Admin switch** on `/admin` (`TwoFactorSetting`, `setSetting` service, confirm dialog when turning off).
  - Screens: `/login/2fa` (app code, recovery code, emailed code), `/login/2fa/setup` (password → scan QR + save recovery codes → verify; goes straight to the dashboard).
  - Limits: `src/lib/rate-limit.ts` (Redis fixed window, `clientIp` = last X-Forwarded-For hop), `src/server/auth/login-guard.ts` (lockout after `security.lockoutThreshold` failures for `lockoutMinutes`, keyed on what was typed; per-IP 100 logins/15 min; 3 codes or resets per email/15 min; 10 per IP), honeypot on code-request and forgot-password forms.
  - Fixtures: Super Admin, President, VP, Treasurer enrolled with a known TOTP secret (`FIXTURE_TOTP_SECRET`); Secretary not; `tests/fixtures/totp.ts` computes real codes.
- **1E done:** sessions, account lifecycle, audit, security emails, idle timeout.
  - Audit: `src/server/services/audit.ts` (`audit()`, IPs masked /24); rows for `auth.login` (with device fingerprint), `auth.login_failed`, `auth.logout`, `auth.password_changed`, `auth.password_reset`, `auth.2fa_enabled/disabled`, `auth.email_change_requested`, `session.revoked`, `session.revoked_all_others`, `user.status.*`, `lt_term.created/ended/cancelled`, `settings.changed` (before/after).
  - Login hook (Better Auth `session.create.after`): audit row, new-device email (`describeDevice`/`deviceHash` in `src/server/auth/device.ts`; first login never alerts), idle clock. Sessions store the proxy-seen IP.
  - Idle timeout (FR-AUTH-009): `src/server/auth/idle.ts` (Redis, `security.sessionIdleMinutesAdmin`, default 30) for Super Admin/LT; members keep 30-day rolling sessions. `getActorState()` ends idle or inactive sessions and the login page explains why (`?reason=idle|inactive`).
  - Lifecycle: `src/server/services/accounts.ts` `setAccountStatus` (permission `member.status`; allowed transitions; revokes all sessions; no self-change; only a Super Admin changes a Super Admin; last active Super Admin protected; audited). LT screens for it come with 2A.
  - Security page: `/app/profile/security` and `/admin/profile` (`SecurityPanel`): change password (logs out other devices), own 2FA on/off (off only when not required), devices list with log out one / all others, change login email (confirmation link to the new address). Profile tab `/app/profile` with Security and Log out.
  - Emails: new-device and change-email templates.
- **2A done:** member records and the LT member list.
  - Services: `src/server/services/members.ts` (`createMember` with Zod `memberInput`, mobile → E.164, unique email per chapter / mobile; `listMembers` search + status filter + sort; `getMember`; `updateMember` (email editable only while invited); `setMemberStatus` active/on_hold/suspended/deactivated, suspend/deactivate also lock the account, reactivate restores it; `sendMemberInvite`, `sendMemberPasswordReset`; `memberActivity`, `memberCounts`), `categories.ts` (list with counts, create, rename, merge). All permission-checked and audited.
  - Actions: `src/server/actions/members.ts`.
  - UI: `/lt/members` (status chips, search, cards on phones / table on desktop), `/lt/members/new`, `/lt/members/[id]` (Profile · Membership · Teams · Activity tabs, status dialogs with reason, invite/reset buttons), `/lt/members/[id]/preview` (read-only, `inert`), `/lt/categories`. Shared `MemberForm`, `MemberHome` (also used by `/app`), `memberPill`.
  - Tooling: `pnpm check:imports` (services importable outside Next.js), smoke tests now run against their own fresh `plutocms_smoke` database (`scripts/smoke-db.ts`), `pnpm db:reset --yes` rebuilds the dev database with the test roster.
- **2B done:** bulk import (FR-MEM-003).
  - Service: `src/server/services/member-import.ts` (`readRoster` CSV via papaparse / XLSX via read-excel-file with ZIP signature check, 2 MB / 2,000 rows; `toRawRows` header aliases; `parseImportDate` DD/MM/YYYY or YYYY-MM-DD; `checkRows` = add-member rules + unknown category + duplicates in file and chapter; `previewImport` saves nothing; `startImport` queues `system` job `members.import` (1 attempt, data kept 1 day); `runImport` re-checks every row, creates, optional invites, progress every 10 rows, audit `member.imported`; `getImportStatus` chapter-scoped).
  - Worker: `src/jobs/processors/system.ts` handles `members.import`. Queue keys are prefixed per database (`queuePrefix()`), so the smoke run's worker and a dev worker never take each other's jobs.
  - UI: `/lt/members/import` (upload → report of ready/skipped rows → confirm with "email invites" option → progress page `?job=<id>` that refreshes until done, leave-and-return safe), "Import" button on the member list, template `public/templates/member-import-template.csv`.
  - Tests: Playwright now starts the worker next to the server, and refuses to run unless the database is `*_smoke` (use `pnpm test:smoke`).
- **2C done:** membership tracking (FR-MSHIP-001…007, 010).
  - Service: `src/server/services/membership.ts` (`membershipState` days left + status in Asia/Kolkata with the settings threshold; `syncMembershipStatus` one CASE UPDATE per chapter or member; `getMembership` own-or-LT, 403 for another member, hidden when `membership.membersSeeOwnDates` is off; `renewMembership` later date only (Super Admin may set earlier), history row + audit `membership.renewed`; `renewalHistory`; `listMembership` 30/60/90/expired/all soonest first, members who left excluded; `expiringCount`). `setMemberStatus` re-syncs (on hold).
  - Daily job: `membership.daily` on `system` (00:30 IST via `upsertJobScheduler` in `src/worker.ts`), status recompute only; reminders in 4C. `pnpm job:run system.membership.daily` (job names may contain dots now).
  - UI: member page Membership tab (dates, status, days left, Renew / Set expiry bottom sheet with note, renewal history), `/lt/membership` (filter chips, cards on phones / table on desktop), LT dashboard "Membership · N expiring soon", member Home wallet card + "Contact the LT to renew" within 30 days (also in Preview as member).
  - Fixtures: `member.draft` expires in 20 days (expiring soon); others 120 days.
- **2D done:** chapter teams and assignments (FR-TEAM-001…003, 007, 008, 011).
  - Service: `src/server/services/teams.ts` (`listTeams` with current assignments; `getTeam` current/upcoming/past; `createTeam`, `renameTeam` (default titles follow), `moveTeam`, `setTeamArchived`; `addAssignment` lead/member + badge title, several teams per member, no overlap in one team; `endAssignment` current ends yesterday / upcoming deleted; `rollOver` copies current assignments to a new term, idempotent; `memberAssignments`; `memberBadges` = LT terms + team roles in one model; `termsFor` default terms from `teams.defaultTermMonths`). The Leadership Team is read-only here (its members are LT terms). All audited, permission `team.manage`.
  - UI: `/lt/teams` (ordered team cards with who serves now, move up/down, rename, archive/restore, add team, Roll over to next term), `/lt/teams/[id]` (Serving now / Upcoming / Past terms, Add person sheet with Lead/Member and badge title, Remove), member page Teams tab (current roles + other terms), LT dashboard link.
  - `termRange` moved to `src/lib/format.ts` (client-safe).
  - Fix: `createInvite` and `acceptInvite` delete by primary key (parallel invites/accepts deadlocked on an index gap lock; regression test added). Playwright runs 4 workers locally.
- **3A done:** PWA app shell (FR-APP-001/002).
  - Install: `src/app/manifest.ts` (standalone, start `/app`, theme navy, any + maskable 192/512), `public/pwa/*` icons and 9 iPhone launch screens from `pnpm pwa:assets` (`scripts/pwa-assets.ts`, sharp), Apple meta + startup images in `src/app/layout.tsx`, viewport `interactive-widget=resizes-content`.
  - Service worker `public/sw.js` (hand-written, D38): app pages network-only with `/offline.html` fallback (no personal data cached), `/_next/static`, `/pwa`, `/brand` cache-first, everything else untouched. Registered from `ServiceWorker` in the shell (production only). CSP gains `worker-src 'self'` and `manifest-src 'self'`.
  - `src/components/app/pwa.tsx`: `OfflineBanner`, `InstallPrompt` (Android/desktop install event; iPhone "Share → Add to Home Screen" sheet; once, never in the installed app), `ViewTransitions` (browser View Transitions API: tabs cross-fade, push slides in, Back slides out; reduced motion = instant).
  - CSS (globals.css): large title collapses into the app bar on scroll (scroll-driven, phones), press state scale(.97), no overscroll bounce, chrome not selectable, tab bar/sidebar stay put during transitions.
  - Installability checked with Chrome's own `Page.getInstallabilityErrors` (Lighthouse 12 dropped its PWA audit); install on real phones needs HTTPS → Phase 8C.
- **3B done:** media pipeline (FR-APP-009, NFR-SEC-006, NFR-PERF-005).
  - Service `src/server/services/media.ts`: type by magic bytes (`sniff`: JPEG/PNG/WebP/HEIF/PDF; HTML/SVG refused), 10 MB images / 20 MB PDFs, sharp decode with 60 MP limit + auto-rotate, crop (sent from the browser, checked against the photo), WebP variants per kind (avatar/logo 320/640, cover 640/1280/1920 + OG 1200×630, service, gallery, certificate), never upscaled, quality stepped down to keep each ≤ 400 KB, metadata never copied (EXIF/GPS gone). Alt text required unless "decorative" (stored as ''). Keys `m/<uuid>/<width>.webp`; rows in `media` (draft). `uploadPdf`: bytes check + ClamAV (`src/lib/clamav.ts`, clamd INSTREAM); without `CLAMAV_HOST` PDFs are refused unless `UPLOADS_SKIP_PDF_SCAN=1` (set in .env.local only).
  - Routes: `POST /api/media` (session, 120 uploads/h per user, size pre-check), `GET /media/m/<uuid>/<variant>.webp|.pdf` (public → immutable cache; drafts only owner / LT / Super Admin, else 404; PDFs get a sandbox CSP). `/media` skips middleware; middleware body limit raised to 21 MB.
  - Schema: migration `0002_profile_hero_images` (`profiles.avatar_media_id`, `logo_media_id`, `cover_media_id`). `src/server/services/profiles.ts` (`setHeroImage`, `draftHeroImages`).
  - UI: `ImageUploader` (`src/components/app/image-uploader.tsx`: Take photo / Choose from gallery → crop with drag, pinch and zoom slider at the fixed aspect → alt text or decorative → upload with progress; 10 MB checked in the browser too), `AvatarEditor` on `/app/profile`. Shared limits/aspects in `src/lib/media-kinds.ts`.
- **3C done:** core section editors (FR-APP-004, FR-APP-010 services, FR-APP-017, FR-SITE-001/004/007/010/016).
  - Service `src/server/services/page-editor.ts`: one Zod schema per section (`SECTION_SCHEMAS`: hero, quick_actions, about_business, about_member, contact) writing the draft profile's columns; `sanitizeRich` (sanitize-html allow-list: p, br, strong, em, ul, ol, li, a with rel="nofollow noopener"); `saveSection` (permission `profile.edit.own` → LT via `.any`; LT edits of someone else audited `profile.section_edited` with before/after); services `saveService` / `deleteService` / `moveService` (max 30, image must be the member's own `service` photo); `loadEditor` (identity, draft, hero images, services, done per section). Migration `0003` adds `profiles.qualifications`; contact JSON gains `bookingUrl`.
  - Actions `src/server/actions/page.ts`. Components `src/components/editor/`: `autosave.tsx` (`EditorScreen` with save indicator in the app bar, `EditingBanner`, `useAutosave` 800 ms debounce, `useReport`), `rich-text.tsx` (bold/italic/lists/link, plain-text paste), `sections.tsx` (Hero with photo/logo/cover slots, Quick actions, About the business, About you, Products and services with add/edit sheet + reorder + delete, Contact and location with hours), `screens.tsx` (`PageOverview`, `SectionScreen`).
  - Routes: `/app/page`, `/app/page/[section]`; LT: `/lt/members/[id]/page`, `/lt/members/[id]/page/[section]` with "Editing <member> as <role>" banner; "Edit page" button on the member screen.
- **3D done:** optional sections and page layout (FR-SITE-001/002/008/009/011, FR-SEO-008, FR-APP-010).
  - Service `src/server/services/page-sections.ts`: `LAYOUT` (13 movable sections; Hero first and chapter footer last are fixed), `pageLayout` (creates the draft's `profile_sections` rows on first use: required on, optional off), `reorderSections`, `setSectionVisible` (required can't hide), `allowedSections` (settings `member_page.allowedOptionalSections`, `testimonialsEnabled`, `paymentsEnabled`), `saveOptional` with `OPTIONAL_SCHEMAS` (gallery: photos + YouTube/Instagram links, limit from `member_page.galleryLimit`; who_i_want_to_meet; certificates; downloads (own PDFs); payments: UPI ID, payee, bank on request), `saveFaq` (`profiles.faq`), `saveSocial` (`social_links`, host must match platform), testimonials (`saveTestimonial` always `pending`, edits reset to pending; `approvedTestimonials` for publish/public), `videoId`, `loadOptional`. Media references checked: member's own, right kind. LT edits audited.
  - Smoke helper `submitAndWait` waits for React's post-submit update (fixes a busy-PC race).
  - UI: `SortableList` (`src/components/editor/sortable.tsx`: drag handle with pointer events + arrow keys, live announcements), `LayoutList` on My Page (order, on/off switches, Done/To do), `sections-optional.tsx` editors (Gallery, Who I want to meet, Testimonials sheet, Certificates and awards, Brochure and downloads with PDF upload, FAQ, Social links, Payments).
- **3E done:** draft, publish, preview, versions, completeness (FR-APP-005…008, FR-APP-011, FR-SITE-018).
  - Service `src/server/services/publishing.ts`: `collect` (snapshot of a profile row: content columns, sections, services, social), `validateForPublish` (required sections, each problem names its section), `publish` (invalid → problems; first publish with `approvals.firstPublish` on → pending `first_publish` approval holding the snapshot; otherwise `applyPublish`), `applyPublish` (copy snapshot to the published row and its child rows, version row, keep newest 10, media shown → public / rest → draft, `members.published_at`, close waiting first-publish requests; 3F's approval calls it), `listVersions`, `restoreVersion` (to draft only; testimonials not restored), `completeness` (required 60 + extras, tips by value; stored in `members.completeness`), `publishState`, `pageData` (render model; never reads membership dates, hidden phones/email or bank details).
  - Member page component `src/components/site/member/member-page.tsx` (template look: hero with photo frame, badges, quick actions, Save contact; facts strip; section nav; sections in the member's order; sticky contact card ≥ 900px; thumb bar on phones; chapter footer; UPI QR via `qrcode`), islands `RevealEmail`, `YouTube` (click to load, nocookie). Used by the preview now and the public page in 3G.
  - Preview: `/preview/[memberId]` (bare layout, own/LT only, framable by our own pages only: `frame-ancestors 'self'`, `frame-src 'self'`), `PreviewFrame` (real iframe at 390 / 1280, scaled). Screens: `PublishBar` (status, Preview, Publish, "before you publish" sheet with Go to section), `/app/page/preview`, `/app/page/versions` (+ LT equivalents) with Restore.
  - Fixes: approval request, publish copy and social links saved by primary key (no-match deletes/updates deadlocked under parallel use, same as the invite fix).
- **3F done:** slugs and approval queue (FR-SLUG-001…008, FR-LT-001/003, FR-APP-007, FR-APP-015 slug).
  - Service `src/server/services/slugs.ts`: `RESERVED` (+ `approvals.extraReservedWords`), `SLUG_RE`, `slugify`, `checkSlug` (invalid / reserved / taken, suggestions with the city), `requestSlug` (members → pending approval when `slugNew`/`slugChange` on; LT changing someone else's applies at once; cooldown `slugCooldownDays` for members only), `applySlug` (re-checked, first approved wins; old slug to `slug_history`, every older entry repointed so redirects never chain; reclaiming your own old slug allowed; nobody else ever gets it), `resolveSlug`, `slugStatus`, `cooldownLeft`.
  - Service `src/server/services/approvals.ts`: `approvalQueue` (slug + first_publish from `approvals`, testimonials from their own status), `decide` (permission `approval.act`; no approving your own request or your own page's testimonial; slug → `applySlug`, first publish → marked approved then `applyPublish`; a taken slug undoes the approval and says so), `pendingCount`.
  - UI: `/app/profile/slug` and `/lt/members/[id]/slug` (`SlugScreen`, `SlugForm` with live check and suggestions), `/lt/approvals` (`ApprovalCard`: before/after, preview link for first publish, explicit Approve / Reject with reason), LT dashboard "Approvals · N waiting", Profile → Page address, member screen → Page address.
  - Public routes (basic; 3G completes): `(public)/[slug]` (published page; old slug → permanent redirect), `(public)/m/[id]` (→ current slug, or the page when none yet), `src/server/services/public-member.ts` (published, not suspended/deactivated).
- **3G done:** public member page (FR-SITE-001…019, FR-TEAM-004/005/010, FR-APP-013, FR-SEO-001/002 basic/003/004).
  - `(public)/[slug]` and `(public)/m/[id]`: published page via `cachedPage` (`src/server/public-page.ts`, `unstable_cache` tagged `member-<id>` + `member-pages`, 1 h safety; publish, member edits/status, approvals, slugs, teams and LT terms revalidate), `memberMetadata` (title, description, canonical, Open Graph, Twitter), segment `not-found.tsx` ("This page isn't available", noindex) for unknown / unpublished / hidden pages.
  - Page additions: Chapter service section (LT terms + team roles, current and past; `member_page.showServiceHistory`), member accent colour from the chapter palette (`branding.accents`, picked in the Hero editor; replaces the brand colour inside the page), "Last updated", tracking island; pages without layout rows show the required sections.
  - Routes: `/api/track` (beacon, 204 always; `src/server/services/tracking.ts`: bots ignored, daily salted visitor hash, no IP stored, referrer category), `/api/vcard/[id]` (vCard 3.0 via `src/lib/vcard.ts`, photo as JPEG), `/api/qr/[id]` (SVG/PNG to `/m/<id>`), `/api/share-image/[id]?size=square|story` (sharp-composed 1080×1080 / 1080×1920). `src/server/services/share.ts` (`publicOrigin` = BETTER_AUTH_URL, `pageLink`, `shortLink`).
  - App: `/app/share` (QR with PNG/SVG download, copy link, WhatsApp / LinkedIn / Facebook / native share, share images with download), Profile → Share & QR code. Preview frame now fills the screen height, has "Open full size", and explains the shrunk desktop view on phones.
  - Smoke runs clear `.next/cache/fetch-cache` (cached pages outlive builds); `pnpm db:reset` does too.
- **4A done:** enquiry form and inbox (FR-NOTIF-001/003, FR-APP-014, NFR-COMP-003).
  - Service `src/server/services/enquiries.ts`: `submitEnquiry` (Zod; honeypot `website` and < 3 s fill time → silently dropped; only published, visible members; 5 per network per hour via Redis keyed by a salted IP hash; same phone to the same member within 10 min → folded; raw IP never stored), `listEnquiries`, `statusCounts`, `getEnquiry` (permission `enquiry.member.own` with the member as resource → another member gets 403; IP hash never returned), `setLeadStatus` (new / contacted / converted; LT changes audited), `newEnquiryCount`.
  - `POST /api/enquiries` (201 sent, also for dropped spam and duplicates; 429 with Retry-After; 400 with field errors). Email to the member is 4B (hook marked in `submitEnquiry`).
  - Page: "Send <name> an enquiry" section after Contact (`src/components/site/member/enquiry-form.tsx`: service prefill from "Enquire about this", privacy note, disabled in preview); Enquire buttons, thumb bar and "Ask for bank details" go to it; successful send counts an `enquiry` event.
  - App: `/app/enquiries` (New / Contacted / Converted with counts, unread dot), `/app/enquiries/[id]` (Call, WhatsApp, Email, message, status picker), badge on the Enquiries tab, Home "N new enquiries" card (also in Preview as member).
- **4B done:** email infrastructure and enquiry emails (FR-NOTIF-002/006/009/010/011).
  - `src/server/services/notifications.ts`: `notify` is the one gate for non-security email (suppression decided here: suspended/deactivated user or member, or an address that bounced → `notification_log` row `suppressed` with the reason, nothing queued; otherwise log `queued` + `email` job), `buildEmail` (subject from `email_templates` with {{placeholders}}, React Email body, HTML + plain text), `deliver` (worker: send, log `sent` + provider id; failures stay `queued` until the last of 3 attempts, then `failed` with the error), `logDirect` (security emails stay instant but are logged; `src/server/email/auth-emails.ts`).
  - Worker: `src/jobs/processors/email.ts` registered in `src/worker.ts` (queue defaults: 3 attempts, exponential backoff).
  - Enquiry email `src/emails/enquiry.tsx` (name, phone, email, service, IST time, source page, message, Reply on WhatsApp / Reply by email, inbox link); queued by `submitEnquiry` after saving.
  - SES feedback: `/api/webhooks/ses` + `src/server/services/ses-webhook.ts` (SNS signature v1/v2 checked against Amazon's certificate from sns.*.amazonaws.com, optional `SES_SNS_TOPIC_ARN`; Delivery → delivered; Permanent bounce / complaint → bounced + `users.email_bounced_at` (migration `0004`); soft bounce noted only; subscription confirmed automatically). LT member screen shows "Email not reachable".
  - DNS: SPF / DKIM / custom MAIL FROM / DMARC + SNS setup written into `plan/phases/phase-8-deployment-migration.md` (8C, Email setup).
  - Fix: `closeDb()` in `src/db/index.ts`; `scripts/ops.ts` closes the shared pool (the invite CLI never exited once security emails were logged, which hung smoke runs).
- **4C done:** expiry reminders and grace period (FR-MSHIP-008/009, FR-NOTIF-004).
  - `src/server/services/reminders.ts`: `sendExpiryReminders` (from the current `expires_on` every run; nearest threshold of `membership.reminderDays` (30 / 7 / 0), so missed days and mid-window dates catch up; at most once per member + expiry date + threshold via `notification_log.dedupe_key` (migration `0005`, unique); "contact" = Treasurer, else President, else the LT; one summary `expiry_lt` per current LT holder per day), `hiddenAfterGrace` (`membership.autoHideAfterGrace` + `graceDays`; used by `publicMember`, so the page and form go away after grace and return on renewal).
  - `notify` takes a `dedupeKey` (duplicate → nothing logged or sent); types `expiry_30`, `expiry_7` (urgent badge), `expiry_0`, `expiry_lt`; templates `src/emails/expiry.tsx`. Subject default now uses {{daysLeft}}.
  - `membership.daily` (00:30 IST) runs status sync + reminders per chapter.
- **4D done:** push, notification emails and announcements (FR-APP-016, FR-NOTIF-007/013, FR-LT-002 member notice, FR-LT-005).
  - Migration `0006`: `user_notifications` (in-app list), `users.announcement_emails` (the only email a member can turn off; enforced in `notify`).
  - `src/server/services/notifications.ts`: new types `approval_result`, `lt_edit`, `status_change`, `announcement` (generic `src/emails/notice.tsx`), `inApp`, `push` (queued `push` job), `tell` (in-app + push + email in one call).
  - `src/server/services/events.ts`: `approvalDecided` (from `decide`), `ltEdited` (from LT edits in page-editor / page-sections / hero images; once per LT person per member per day via dedupe key), `statusChanged` (from `setMemberStatus`), `enquiryPush` (from `submitEnquiry`).
  - Push: `web-push` (VAPID keys in `.env.local`; `VAPID_SUBJECT`), `src/server/services/push.ts` (`saveSubscription`, `removeSubscription`, `deliverPush`: gone devices 404/410 removed), service worker `push` + `notificationclick` (opens the right screen), `email` processor routes `push` and `announcement.batch` jobs.
  - Announcements: `src/server/services/announcements.ts` (`announcement.send`; active members only; batches of 50 through the queue; in-app always, push / email optional; retried batches don't duplicate), `/lt/announcements` (compose + sent list), LT dashboard link.
  - Member: `/app/notifications` (list, marked read on open; push switch for this device; announcement-email switch), bell with unread dot on Home, Profile → Notifications.
- **5A done:** chapter home page (FR-CHAP-001/002/006/007, FR-TEAM-006), built from the owner's template in `html/`.
  - `src/server/services/chapter-home.ts`: `BLOCKS` (hero, features, about, stats, how, directors, messages, events, testimonials, visit; field descriptors + template defaults), `homeBlocks`, `saveBlock` (`chapter_home.edit`, validated, audited `chapter_home.edited`), `publicRoster` (published + active/on hold only), `chapterPeople` (current LT from terms; teams from current assignments, hidden members dropped), `chapterInfo`.
  - Public: `src/app/(public)/layout.tsx` + `src/components/site/shell.tsx` (header, footer), `src/app/(public)/page.tsx` (cached, tags `chapter-home` + `member-pages`), `src/components/site/home.tsx` (sections; `*word*` = gradient highlight), `visit-form.tsx` → `POST /api/visit` (`submitVisit` in `enquiries.ts`: enquiry kind `visit`, honeypot, 3 s fill time, rate limit, duplicate window). Member pages now sit under the chapter header/footer.
  - LT: `/lt/chapter` generic block editor (lists: add / remove / move up), `src/server/actions/chapter-home.ts` (revalidates `chapter-home`), LT dashboard link for editors.
  - `settings.chapter_home.editorRoles` typed as `LtRole[]`. Smoke helper `fillRequired` now stores real avatar files (fake rows caused 404s once the home page showed every member).
- **5B done:** directory and category pages (FR-CHAP-003/004/005/007, FR-SEO-007, NFR-SEC-012).
  - `src/server/services/directory.ts`: `byBusiness` (A–Z by business), `listings` (category and category-city pages, A–Z), `findListing`, `otherMembers` (same category first, max 6), `searchMembers` (name, business, category, city, tagline, about text; LIKE wildcards escaped; public ids only).
  - `publicRoster` now applies the grace-period hide rule (same as `publicMember`) and returns `categorySlug`; `pageData` returns `categorySlug`. `cachedRoster` in `src/server/public-page.ts` (tags `directory`, `member-pages`).
  - Routes: `/members` (`src/app/(public)/members/page.tsx`), `/members/[listing]` (unknown/empty → 404), `/directory` → 301 (`next.config.ts`), `GET /api/members/search` (60/min per IP → 429; verified crawlers exempt, result cached a day in Redis).
  - `src/lib/crawlers.ts`: reverse + forward DNS check for Googlebot, Bingbot, Applebot, YandexBot.
  - UI: `src/components/site/{member-card,directory,directory-grid,breadcrumbs,other-members}.tsx`; member page gets a breadcrumb and "Other members in …"; header/hero links go to `/members`; home shows "See all N members".
  - Freshness: publish and member status/category changes now also revalidate tag `directory` (home, directory, category pages).
- **5C done:** visitor and join requests (FR-CHAP-006, FR-LT-004, FR-NOTIF-005).
  - Pages `/visit` and `/join` (`src/app/(public)/{visit,join}/page.tsx`) reuse the home `Visit` section (`kind` prop, h1 on its own page); `VisitForm` takes `kind` (join asks about the business → `message`). Header/footer link to `/visit`; footer adds "Join the chapter".
  - `src/server/services/visitors.ts`: `ltPeople` (current LT from terms), `notifyVisitorRequest` (settings `notifications.ltRecipients`, else the current LT; addresses with an account go through it, others are emailed as plain addresses), `listVisitors`, `getVisitor`, `newVisitorCount`, `updateVisitor` (status new/contacted/visited/joined/closed, assignee must be current LT, notes; audited `visitor.updated`). Permission `enquiry.visitor.manage`.
  - `notify()` accepts `recipientUserId: null` + `toEmail` (no account → no suppression); new type `visitor_enquiry` (NoticeEmail layout).
  - LT: `/lt/visitors` (status tabs with counts), `/lt/visitors/[id]` (details, Call / WhatsApp / Email, follow-up form), `src/server/actions/visitors.ts`; dashboard row "Visitors · N new". `StatusPill` gains visited / joined / closed.
- **5D done:** insights and chapter analytics (FR-APP-012, FR-LT-006).
  - `src/server/services/insights.ts`: `memberInsights` (`analytics.own`, LT may view any), `chapterAnalytics` (`analytics.chapter`: totals, enquiries generated, top 10 pages, top 10 completeness, pages that need work), `rollupAnalytics` (daily counts per member/IST day/type into `page_event_daily`, last 7 completed days, idempotent; raw events > 90 days purged by primary key). Windows 7/30/90 read raw events (kept 90 days).
  - Worker: `analytics.rollup` scheduled 01:00 IST (`src/worker.ts`, `src/jobs/processors/system.ts`).
  - UI: `src/components/app/insights.tsx` (`WindowTabs`, `StatGrid`, `ReferrerBars`, `tapStats`), `/app/insights` (the tab existed without a page), `/lt/analytics`, LT dashboard row "Analytics".
  - Member page: tracked **Share** button (`ShareButton` in `islands.tsx`: share sheet or copy link), FR-SITE-004.
  - Test seed: published fixture profiles get a public WhatsApp number (quick actions exist on seeded pages; smoke no longer depends on test order).
- **6D done:** performance hardening (NFR-PERF-001–007). Lighthouse CI (`@lhci/cli`, dev): `pnpm lhci` builds into `.next-lhci`, serves on :3102 against the dev DB and audits `/`, `/members`, a member page (3 runs, mobile, slow 4G, 4× CPU). Uses the installed Chrome in new headless mode (Playwright's Chromium / old headless reported seconds of phantom blocking time). Budgets in `lighthouserc.cjs` (D91/D92).
  - Results 2026-12-10 (median of 3): home 71 / SEO 100 / A11y 100 / BP 100; `/members` 100 / 100 / 100 / 100; member page 81 / 100 / 100 / 100. CLS ≈ 0 everywhere; script 125–130 KB. Started at 45 / 71 / 51 with SEO 92 and A11y 85–92. Real (observed) main-photo paint < 0.9 s on every page; the lab LCP (3.8–4.0 s) is Lighthouse's slow-phone model counting the framework scripts before the photo.
  - What helped (kept): content photos through Next's image optimizer (`src/lib/img.ts`, `images.remotePatterns` for lvbpluto.com, D71); main photos preloaded from the head (`preload()` in `home.tsx` / `member-page.tsx`), eager member photo, no fade on it (`site-extra.css`); member list fetched on demand (`/api/roster`, `SiteChrome` without props) instead of embedded in every page; FAQ and member card moved out of `home-islands.tsx` (`faq.tsx`, `member-card-link.tsx`) so member pages don't load the home page's code; absolute canonicals (`metadataBase`); accessibility: muted text `--ink-3` #5A6B77 (4.5:1), key/value lists as role=list (no dt/dd around icons), hero feature titles h2, view toggles `role=group` + `aria-pressed`.
  - Tried and undone: lazy hydration of below-the-fold sections (no measurable gain, added risk); a static hero instead of the slider (1 point; owner kept the slider).
  - `forgetDatabase()` now also clears the rebuilt database's BullMQ keys and worker heartbeat (an overdue daily job fired on worker start after the PC slept).
- **6C done:** crawl files, revalidation, IndexNow (FR-SEO-010/011/013/014/016).
  - `src/server/services/crawl.ts`: `sitemapEntries` (public pages, category pages, member pages with lastmod = published profile's `updatedAt`, avatar as image), `robotsRules` (private paths closed; GPTBot/ClaudeBot/PerplexityBot/Google-Extended blocked when Settings → SEO says so), `llmsText`. All built from `publicRoster` (now returns `updatedAt`), so hidden/suspended/unpublished members drop out of sitemap, llms.txt and directory together.
  - Routes: `src/app/sitemap.ts`, `src/app/robots.ts`, `src/app/llms.txt/route.ts` (404 when switched off), `src/app/indexnow-key.txt/route.ts` (404 until `INDEXNOW_KEY`), `src/app/api/internal/revalidate/route.ts` (HMAC token derived from BETTER_AUTH_SECRET). Search Console verification tag from Settings → SEO on public pages.
  - Revalidation pipeline: `src/server/refresh.ts` `refreshPublic()` (drop tags now + queue `revalidate` job) used by publish, member status/details, slug requests/approvals and public settings. Worker `src/jobs/processors/revalidate.ts` → `runRevalidate` (`src/server/services/revalidation.ts`): worker-made changes call the internal endpoint; then IndexNow (one POST with changed URLs; 200/202 ok, else retried). The daily membership job queues a refresh (D75 resolved).
  - Env: `INDEXNOW_KEY` (validated) and `INDEXNOW_ENDPOINT` (tests). IndexNow stays off locally.
- **6B done:** metadata and structured data (FR-SEO-002/005/006/008/009/012/015, FR-TEAM-009).
  - `src/server/seo/meta.ts`: Settings → SEO patterns filled part by part (a part with an empty placeholder is dropped with its separator); titles ≤ 60 (trailing parts dropped first, then a clean cut), descriptions ≤ 160. `src/server/seo/member.ts`: `autoSummary` (who, what, where, since, for whom) and `memberSeo` (member's own title/description/summary win; taglines that repeat the business name are skipped). Computed in `pageData` (`d.seo`), so it is cached and refreshed with the page and on SEO settings changes.
  - `src/server/seo/jsonld.ts` (typed with schema-dts, dev dependency): member page @graph = LocalBusiness subtype by category (+ address or areaServed, hours, sameAs, services as Offers, reviews + AggregateRating from approved testimonials), Person (founder, `memberOf` OrganizationRole per current chapter role), chapter Organization, WebPage (breadcrumbs, `dateModified` = the visible "Last updated"), FAQPage. Home: WebSite, Organization (+ members, LVB India parent), recurring meeting Event from the meeting day/time (next date, `eventSchedule` P1W/P2W), dated events from the home block. Directory and category pages: CollectionPage + ItemList + breadcrumbs. `JsonLd` component escapes "<" so the block can't be closed early.
  - Only public page data goes in (`memberLd()` in `src/server/public-page.ts`): hidden phones, hidden email and membership dates can't appear (integration test).
  - "In short" summary block at the top of member pages (`.mp-summary`, site-extra.css). Editor: "Search and sharing" screen (`/app/page/seo`, also for LT editing) with summary, search title (60) and description (160), counters and a search-result preview.
- **6A done:** Super Admin settings (FR-SET-001–015, FR-NOTIF-012, D77).
  - Settings service `src/server/settings/index.ts`: all of a chapter's settings cached in Redis as one map (`settings:<db>:<chapterId>`, 1 h, dropped on every write; reads skip a Redis that isn't ready, 300 ms ceiling), `getGroup`, `writeSettings` (Super Admin; one `settings.changed` audit row per changed key with before/after; secrets masked), `settingRowsChanged` (cache drop + maintenance key). `forgetDatabase()` (`src/lib/redis.ts`) clears a rebuilt database's keys (smoke, integration, db:reset).
  - Registry `src/server/settings/groups.ts`: 13 groups, fields with kind/limits; the Zod schema is derived from them (`groupSchema`). Only settings that change something are listed (D80).
  - Admin service `src/server/services/settings-admin.ts`: `loadGroup`/`saveGroup`/`restoreGroup` (General also writes the chapter row: name, meeting day/time, venue), templates (`listTemplates`, `saveTemplate` refuses unknown placeholders, `restoreTemplate` deletes the row, `previewTemplate`, `sendTestTemplate`), `sendDeliveryTest`.
  - Email: one generic `CopyEmail` (`src/emails/copy-email.tsx`, small Markdown: `#`, `##` code, `**`, `[button](link)`, `-`, `>`, `~` small print; values inserted as plain text after parsing; only http(s)/mailto/tel links). All 15 emails' copy in `src/emails/template-defaults.ts` (with placeholder labels + samples); per-type components deleted. `services/email-copy.ts` composes every email (queued and security). A row in `email_templates` = edited copy (migration 0007 adds `preview`, deletes unedited seeded rows; seed no longer inserts them).
  - Delivery (D77): `lib/mailer.ts` takes a `Delivery` (server env / SMTP / SES; one transport per config); `services/mail-delivery.ts` reads Settings → Email delivery + sender name/email (now used as From). Secrets sealed with AES-256-GCM (`lib/secret-box.ts`, key derived from BETTER_AUTH_SECRET).
  - Wired settings that nothing read before: sender, enabled email types (off → logged "Turned off in settings"), enquiry limit per hour, directory search limit (D73), contact phone/email on /contact.
  - Maintenance mode: middleware now runs on the Node.js runtime and reads `maintenance:<db>` (≤ every 5 s): public pages → 503 + `Retry-After: 3600` with the message; `/login`, apps and `/api` keep working; dashboard banner.
  - Dashboard `/admin`: health (DB, Redis, worker heartbeat `worker:<db>` every 30 s / 90 s expiry, last backup `backup:<db>:last` from Phase 8), counts, failed emails, member totals, recent activity, settings links, 2FA switch. `src/components/app/dashboard.tsx` (`Count`, `FailedEmails`) shared with `/lt`.
  - Screens: `/admin/settings` (groups), `/admin/settings/[group]` (`SettingsForm`; side list on desktop), `/admin/settings/emails` + `/[key]` (`TemplateEditor`: placeholders tap-to-insert, live sandboxed preview, send test, restore), `/admin/export` (ZIP of CSVs via fflate, now a runtime dependency; secrets left out; audited `data.exported`).
  - Smoke: `tests/smoke/settings.spec.ts` runs in its own Playwright project (`settings`), as a second pass in `scripts/smoke.sh`, because it changes chapter-wide settings.
- **Password-only login (owner decision 2026-12-09, D81):** email-code and magic-link login removed (Better Auth `emailOTP`/`magicLink` plugins, code form, actions, limits); their endpoints 404. 2FA's emailed backup code is unchanged. FR-AUTH-002 marked removed.
- **Member page hero redesign (owner request 2026-12-09):** desktop: digital-card panel (QR, Save contact, Share) fills the hero's right side; phones: centred contact card, WhatsApp/Call/Email tiles, one-line breadcrumb, and one bottom bar at a time (`ActionBarSwap` island: the site tab bar until the hero buttons scroll away, then the member's action bar). Category-only tagline ("X in Vadodara") hidden. CSS at the end of `src/styles/site-extra.css`.
- **5E done:** LT dashboard and audit log viewer (FR-LT-001, FR-LT-010, FR-NOTIF-009, D57/D66/D68).
  - `src/server/services/audit-log.ts`: `diff` (before/after at read time), `actionLabel`, `ACTION_GROUPS`, `auditEntries` (`audit.view`, 50 per page; filters done by, member, type, from/to in IST), `myActivity` (`audit.view.own`), `auditCsv` (`audit.export`, President + Super Admin; quoted cells, formula neutralised, BOM + CRLF; the export itself is audited), `recentActivity`, `failedEmails` (failed/bounced, 30 days), `pastGrace` (only when auto-hide is off). Login entries show the browser ("Chrome on Windows"), not the device hash.
  - UI: `/lt` dashboard (Needs attention: approvals, expiring soon, new visitors, emails not delivered; past-grace card; failed-emails card; recent activity; all LT tools), `/lt/audit` (+ `/lt/audit/export` CSV route), `/app/profile/activity`; `src/components/app/audit-list.tsx`.
  - **Database clock fix:** pool connections now `SET time_zone = '+00:00'` (`src/db/index.ts`; smoke helpers too). XAMPP runs on IST, so `CURRENT_TIMESTAMP` defaults were stored 5½ h ahead of what the driver (UTC) assumed. Production MySQL is UTC, so this only showed locally. Dev rows created before the fix keep the shifted times (dev data only).
  - Smoke builds use their own folder `.next-smoke` (`NEXT_DIST_DIR`, `scripts/smoke.sh`), so a running `pnpm dev` can't corrupt them.
- **Public site rebuilt on the owner's template (2026-12-09, owner: "I cannot compromise with design").** The 5A–5D public pages were a Tailwind re-interpretation; they now use the template itself.
  - CSS: `src/styles/site.css` is GENERATED from `html/css/{style,pages}.css` by `pnpm site:css` (`scripts/site-css.ts`): verbatim, every selector scoped under `.site` so nothing leaks into the app. Only what the template lacks goes in `src/styles/site-extra.css` (fonts via next/font, `overflow-x: clip` instead of the template's `hidden` so sticky works, inline svg vs Tailwind reset, forms, hours table, map placeholder).
  - Shell (`src/components/site/chrome.tsx` client, `shell.tsx` server): top bar, header with all 7 nav items + search (Ctrl+K) + Plan a visit, mobile tab bar with Members FAB and "More" drawer, member quick-view sheet (`[data-open]`), toast, back-to-top, reveal on scroll. Footer + `PageHero` in `shell.tsx`; shared pieces (`Ph`, `BizLogo`, `ContactButtons`, `catIcon`) in `parts.tsx`; template copy for inner pages in `content.ts`.
  - Pages = template pages: `/` (`home.tsx` + `home-islands.tsx`: slider, acronym, step explorer, members explorer, org chart, message tabs, events, visit), **new** `/about`, `/leadership`, `/events`, `/gallery`, `/contact` (+ `/visit`, `/join` in the contact layout), `/members` + category pages (`directory.tsx`, `directory-grid.tsx`), member page (`member/member-page.tsx`: hero, facts, sticky section nav with scroll-spy, sidebar, prev/next, mobile action bar; all 14 section types in template idioms). Preview frame wraps the member page in `.site site--bare`.
  - `publicRoster` now also returns `role` (current LT), `tagline`, `refer` (ideal client), public `whatsapp`/`phone` (never email). `cachedChapterSite()` in `src/server/public-page.ts` serves home/about/leadership/events.
  - Map on /contact loads on tap (privacy; Google's iframe also logged console errors). Stats count-up is a React island (`CountUp`) — DOM text edits caused a hydration mismatch.
- **Real chapter data (owner's roster PDF, `roster/`).** `roster/roster.json` + `roster/photos/` (16 photos, 14 logos, extracted from `LVB Pluto Chapter Roster (2).pdf`). `src/db/seed-real.ts`: chapter meeting details, 16 categories, 16 published members (photo, logo, public phone + WhatsApp + email), LT terms (President Harun Kazi, VP Sudhanshu Makwana), 11 co-ordinator roles as chapter teams, home blocks (stats, directors, messages, meetings, step 1). Idempotent; profiles and blocks are created once, later app edits win.
  - Commands: `pnpm db:reset --yes --real` (real chapter + only the Super Admin test login `admin@test.local`), `pnpm db:seed:real` (add/refresh the roster in the current DB). Dev DB is now the real chapter; backup of the previous dev DB: `.data/backups/plutocms-before-real-2026-12-09.sql`.
  - Members are `invited` (no passwords): send invites from `/lt/members` when ready.
- **7A done:** security review, privacy, member data rights, backups and restore.
  - **Consent and privacy (NFR-COMP-001):** a required checkbox on the invite form (`acceptInviteAction`; `users.consent_at`). Members without consent get the `/consent` screen once (`Actor.consentRequired`, enforced in `requireActor` and `safeNext`). The public `/privacy` notice (draft, D94) is linked from the footer, the enquiry form and the visit/join form.
  - **Your data (NFR-COMP-002):** service `src/server/services/member-data.ts` with `exportMemberData`, `requestDeletion` and `anonymiseMember`. UI:
    - `/app/profile/data`: download as JSON, or ask for deletion (the Super Admin is told in the app).
    - Route `/app/profile/export` (`?member=` for the Super Admin).
    - Super Admin "Download data" and "Delete member data" on `/lt/members/[id]`: type the name to confirm. Personal data, page, files, enquiries and logins are removed; rows stay as "Deleted member N" so the audit log stays whole.
    - All of it is audited.
  - **Backups (NFR-AVAIL-002, FR-SET-011):** `src/server/services/backup.ts` runs mysqldump → gzip → AES-256-GCM (`BACKUP_ENCRYPTION_KEY`) → backups bucket under `db/<database>/`, plus an encrypted media inventory. Old backups are pruned to the "Keep backups for" setting (Data and maintenance, default 30 days). Worker job `system.backup.db` runs daily at 02:00 IST and sets the dashboard's last-backup time. Commands: `pnpm backup:run | backup:list | backup:restore <key|latest> <new_db>`. Runbook: `docs/runbooks/restore.md`.
  - **Restore tested:** backup of the dev DB → restore into `plutocms_restoretest` → 16/16 members and 34/34 tables → a production server on :3103 against it served the restored data (a value changed only in the copy showed in a vCard) → test DB dropped.
  - **Security checklist** (`plan/05-security.md`) signed off, each item mapped to its tests. `pnpm audit --prod`: no high or critical issues.
  - **Accessibility sweep** (`tests/smoke/a11y.spec.ts`, axe WCAG 2.2 AA, serious and critical) over 8 public, 9 member and 12 LT/admin screens. Fixes:
    - `--color-subtle` → `#5A6B77`;
    - WhatsApp/Facebook brand buttons darkened (`#1A7F45`, `#0F6BDB`);
    - privacy links underlined;
    - the two home scroll strips are keyboard-focusable;
    - no opacity-dimmed text (enquiry/visitor counts, hidden page sections).
  - Small additions: icons `download` and `trash`; `Dialog` children optional; `deletePrefix()` in `src/lib/r2.ts`.
- Owner's chapter website template is in `html/` (LVB Pluto). It is the design for the **public site only**. The logged-in app has no template; its design is `plan/11-app-experience.md`.
- `design.md` rewritten: shared brand tokens taken from the template (navy `#0B4A6B`, gold `#E3A33B`, Plus Jakarta Sans); two surfaces (public site / app).
- Deferred: nothing built yet; open questions below must be answered at the sub-phases noted.

## What's next

**Deployed (2026-12-11, owner request, ahead of the 7B sign-off):** the production stack runs on the shared VPS 208.87.135.37 (`proprail-vps`) in `/opt/plutocms` at **https://lvbpluto.208-87-135-37.sslip.io**. It has its own containers: web, worker, MariaDB 10.11, Redis, SeaweedFS, ClamAV and a Mailpit catch-all. nginx proxies to 127.0.0.1:2093 with a certbot certificate. Other apps on the server were not touched. Details: `deploy/README.md`.
- **Live on https://lvbpluto.com since 2026-12-12:** A records point to 208.87.135.37; `go-live.sh` has run, so the certificate covers lvbpluto.com, www and the sslip address, and `BETTER_AUTH_URL=https://lvbpluto.com`. The domain's MX record was `lvbpluto.com` (mail now reaches the VPS). The owner was advised to add `mail.lvbpluto.com` → 51.195.160.112 and point MX at it, if mailboxes live on the old host.
- **Super Admin:** admin@digitalwebweaver.com. The temporary password was given to the owner and removed from `.env`; 2FA is set at first login.
- **Old site's indexed addresses kept (owner, 2026-12-12):** the public pages are now `/chapter-members` (with category pages `/chapter-members/<category>`), `/about-us` and `/contact-us`. The earlier `/members`, `/about`, `/contact` and `/directory` 301 to them (`next.config.ts`). The new names are reserved as member slugs. Also `/leadership-team` (`/leadership` 301s to it). The old site's `/member/<id>` pages 301 to the member's page: 12 were matched by name and listed in `next.config.ts`, and the other 22 old ids (former members) go to `/chapter-members`. `/event/<id>` goes to `/events`.
- **Admin navigation and onboarding (owner request, 2026-12-12):**
  - **Grouped sidebar:** Overview, People (Members first), Chapter, Reports, Site and Account (`src/components/app/nav.ts`, `src/server/nav.ts`). Items are filtered by the same permission as each page, with badges on Approvals and Visitors.
  - **Phone tabs:** the Super Admin has 5 (Dashboard, Members, Approvals, Settings, More → `/lt/more`); LT phones keep 6 tabs.
  - **Members "Setup" column and filters:** Not joined yet, Page not live, Page under 60%, Ready (`setupStage()`).
  - **"Get invite link":** creates a fresh link without sending email, with Copy and WhatsApp buttons (`memberInviteLink()`, audited as `member.invite_link`).
- **Chapter page photo uploads (owner request, 2026-12-12):**
  - Photo fields in `/lt/chapter` are a new `image` field type with an **Upload photo** button (`photo-field.tsx`). It uses `POST /api/media` with `chapter: true`: needs `chapter_home.edit`, owned by no member, public at once.
  - `optimized()` serves the stored WebP sizes for `/media/m/…` photos.
  - The 7 old-site photos still linked from content (`/assets/frontassets/…`) broke when DNS moved. They were copied to `/var/www/plutocms-assets` on the VPS and are served by our nginx site file at the same addresses. Replace them by uploading in the editor; the nginx location can then go.
- **Email live (2026-12-13):** the server's mail service is Gmail SMTP (`lvbplutochapter@gmail.com`, App password, port 465), set in `/opt/plutocms/.env` `SMTP_URL`. Settings → Email delivery stays on "Server setting". The sender email is now the Gmail address (Gmail only sends as itself). The test email was accepted by Gmail. Limit is about 500 emails a day. Mailpit is no longer used.
- **Fixes found by the deploy:**
  - `getChapter()` reads headers before the DB, so the image builds without a database.
  - mysql2 `jsonStrings: true`: MariaDB 10.5+ and MySQL 8 flag JSON columns and the driver parsed them twice.
- **Open:**
  - real email in Settings → Email delivery (until then mail goes to the catch-all);
  - an off-server copy of backups;
  - real LT term dates (Q17; the badges use roster-derived dates);
  - CI checks on PRs.

**7B** — end-to-end acceptance (local): the owner walks through every role's journeys, then the **development-complete sign-off**. Owner items still open:
- approve the privacy notice wording (D94);
- store the backup key (D95);
- Rich Results Test (D85);
- public site review;
- real LT term dates (Q17).

## Verification commands (from repo root)

```bash
E:\xampp\mysql_start.bat     # XAMPP MariaDB on :3306 (no Docker on this machine)
pnpm install
pnpm db:migrate && pnpm db:seed
pnpm dev                      # web on http://localhost:3000
pnpm worker:dev               # BullMQ worker
pnpm typecheck && pnpm lint
pnpm test:unit
pnpm test:int
pnpm test:e2e
pnpm test:smoke               # build + boot + key routes + @smoke specs
pnpm db:check                 # schema ↔ migrations in sync
pnpm lhci                     # Lighthouse budgets
```

(These commands become available as Phase 0 creates them.)

## How to resume a session

1. Read `CLAUDE.md` (rules) and this file.
2. Open the spec for the current sub-phase in `plan/phases/`.
3. Check the requirement IDs it implements in `requirements/`.
4. Check `dev/SESSION-LOG.md` (top entry) for what happened last and anything deferred.
5. Before touching the DB, read the relevant `src/db/schema/*` files and the latest migration.
6. Build only what the sub-phase specifies; follow `design.md`.
7. Run the acceptance checks and `pnpm test:smoke`.
8. Update `dev/PROGRESS.md`, this file and `dev/SESSION-LOG.md`.

## Open decisions / things to revisit

Every open question carries a recommended answer (owner preference, 2026-12-08). Approve or change it; until then the recommendation is what gets built.

### Needs your answer

| # | Question | Recommended answer | Why | Needed before |
|---|---|---|---|---|
| Q17 | LT and co-ordinator **term dates** are not in the roster | Imported with a placeholder term (1 Dec 2026 – 1 Jun 2027); tell me the real dates or set them at `/lt/terms` and `/lt/teams` | Badges show the term on member pages ("President · Dec 2026–Jun 2027") | Before go-live |
| Q18 | About, Leadership, Events, Gallery and Contact pages are new (template pages). Their fixed copy (story timeline, benefits, membership plans, FAQ, gallery photos, LVB India phone/email) comes from the template's `data.js`. Make them editable at `/lt/chapter`? | Yes, as extra blocks in a later sub-phase (5E or 7); until then they are edited in `src/components/site/content.ts` | The LT can already edit everything on the home page; inner pages should follow | Phase 7 |
| Q19 | Contact form tabs: the template has "Plan a visit / General enquiry"; there is no general-enquiry inbox in the requirements | Tabs are "Plan a visit / Join the chapter" (both exist, FR-CHAP-006). Add a general enquiry type only if you want one | Nothing gets lost in an inbox nobody reads | — |
| Q20 | Roster PDF page 5 "Hot categories we're looking for" (Yoga, Physiotherapist, Interior Designer…) | Show them on `/join` as a chip list, editable at `/lt/chapter` | Visitors invite the right people | Phase 7 |
| Q21 | `roster/` holds members' phones and emails | Keep it out of git (add `roster/` to `.gitignore` at the first commit, Phase 8A); the database is the source after import | Personal data stays out of the repository | Phase 8A |
| Q22 | Member pages have only what the roster has (photo, logo, category, phone, email) | Members fill in about, services, gallery etc. in the app; or send me details and I add them to `roster/` | A ready site needs real "about" text; I won't invent it | When you have details |
| Q23 | **Parked by owner 2026-12-10:** support another frontend template, or let the Super Admin switch themes | **Recommended:** one template plus Super Admin "skins" (brand colours, fonts, 3–5 member-page layouts — FR-SET-002, D60). A one-off swap to a new template is also fine: only the public site layer changes (CSS via `pnpm site:css` + ~15 site components), the data/services stay; estimate after seeing the template (~2–4 days for a similar size). Runtime switching between full templates is possible but doubles every future public-site change and test | Cheapest to maintain while still giving a "change the look" option | Later (owner to raise) |
| Q15 | "No Cloudflare" covers Turnstile (done). Does it also cover the **CDN/DNS proxy** and **R2 file storage** in the deployment plan? | Yes, no Cloudflare at all: files stored on the VPS with SeaweedFS (same S3 API we use locally, so no code change) plus a daily off-server backup; public pages cached by Next.js and the VPS reverse proxy; DNS at your registrar. Add a CDN (e.g. Bunny) only if speed tests from India miss the targets | One provider (SSD Nodes) to manage; the code already speaks S3, so storage can move later without rewrites | Phase 8 (rename `R2_*` env vars to `S3_*` then) |
| Q3 / Q13 | Final domain | `lvbpluto.com` (the current site's domain) | Member pages inherit the existing domain's search ranking | Phase 8 |
| Q16 | SSD Nodes data centre | The location closest to India from SSD Nodes' list (check when ordering; Asia-Pacific if available) | Page-speed target is under 1 second on 4G in India; distance adds delay on every request | Phase 8 |

### Decided / technical notes

| # | Item | Decision | When |
|---|---|---|---|
| Q1 | All four LT roles edit every member | ✅ Confirmed by owner (2026-12-08); permission matrix built that way | 1C |
| Q9 | Combined "Secretary Treasurer" | ✅ Confirmed: one person holds two LT terms; badge reads "Secretary · Treasurer" | 1C |
| Q2 | LT approval scope | ✅ Accepted (2026-12-08): new slugs, slug changes, testimonials always; first publish on at launch (settings switch) | 3F |
| Q4 | Single or multi-chapter | ✅ Accepted: single chapter, tenant-ready model | — |
| Q5 | Free vs paid | ✅ Accepted: everything free | — |
| Q6 | Member leaves | ✅ Owner (2026-12-08): page hidden (410), data kept; rejoining = LT reactivates, everything comes back. **No alumni status** (removed from schema, migration `0001`) | 2A |
| Q7 | Hosting | ✅ Owner: SSD Nodes VPS (Coolify assumed for deploys) | Phase 8 |
| Q8 | Grace period | ✅ Accepted: 15 days | 4C |
| Q10 | Directors | ✅ Accepted: editable home-page content, no accounts | 5A |
| Q11 | Give & Ask, Request an introduction | ✅ Accepted: keep the template's language and flows | 3D |
| Q12 | Directory address | ✅ Owner: **`/members`** (category pages `/members/<category>`); `/directory` redirects to it | 5B |
| Q14 | CAPTCHA | ✅ Owner: no Cloudflare Turnstile. Protection = lockout + per-IP/per-email rate limits + honeypots on public forms | 1D |
| A1 | LT tab bar | ✅ Accepted: keep 6 tabs | 3A |
| D7 | `.github/modernize/` | ✅ Accepted: delete + `.gitignore` before the first commit | 8A |
| — | Better Auth / Drizzle / SES | As chosen | — |
| — | Owner's chapter HTML template | In `html/` (public site only) | — |
| E1 | No Docker on the dev machine | XAMPP MariaDB + Redis for Windows + Mailpit + SeaweedFS (`pnpm services:start`) | — |
| E2 | `next start` warns with `output: standalone` | Harmless locally; Docker image runs `node .next/standalone/server.js` | 8A |
| D1 | shadcn/ui not installed | Native elements (`<dialog>`, `<select>`, checkbox switch) + Tailwind; add shadcn only when native can't do it | — |
| D2 | Hover states reviewed live in `/dev/design` | OK | — |
| D3 | `BottomSheet` swipe-to-close / back-button close | 3A native-feel layer | 3A |
| D4 | `pnpm audit --prod`: 1 moderate (esbuild dev server via better-auth tooling) | Accepted (only high/critical block); recheck on upgrades | 7A |
| D5 | Seeded passwords | Fixtures get a test password; Super Admin only via `SUPER_ADMIN_PASSWORD` or invite | — |
| D6 | CSP: strict nonce on dynamic routes; public static pages allow inline scripts (can't carry a per-request nonce) | Accepted for SEO/speed; revisit with hashes/SRI | 6D |
| D8 | MinIO binaries no longer published | Local S3 = SeaweedFS | — |
| D9 | Sessions 30 days rolling for everyone | ✅ 1E: 30-minute idle timeout for Super Admin/LT (Redis idle clock); members 30 days rolling | — |
| D10 | Better Auth looks up users by email globally (email unique per chapter) | Fine for one chapter | — |
| D11 | Tabs link to pages not built yet (show 404) | Expected during development | 1E–6A |
| D12 | Security emails sent inline | Move to queue + notification_log + suppression | 4B |
| D13 | Email copy in React templates; seeded `email_templates` unused | Wire editable copy | 6A |
| D14 | React Email packages | `@react-email/render` + own layout | — |
| D15 | Mutating services re-check permissions themselves (`requirePermission` inside e.g. `createTerm`), not only the Server Action | Defence in depth: a future caller can't skip the check | — |
| D16 | LT term changes audit | ✅ 1E: `lt_term.created/ended/cancelled` | — |
| D17 | 2FA requirement | Owner (2026-12-08): Super Admin can switch "Require 2FA for LT and Super Admin" off from `/admin` (default on). FR-AUTH-007 / FR-SET-007 updated | — |
| D18 | Email-code and magic-link login skip Better Auth's 2FA step | Refused for 2FA accounts (session hook + no email sent); those accounts use password + second factor | — |
| D19 | Rate limits use a Redis fixed window (can allow up to 2× a limit across a window edge) | Fine for these limits; sliding window if ever needed (`ponytail:` note in code) | — |
| D20 | Per-IP login limit is 100 per 15 minutes (not 30) | A whole chapter may log in from the meeting venue's Wi-Fi; per-account lockout stops guessing | — |
| D21 | "Approximate location" on the devices list (FR-AUTH-010) | Shown as masked network (e.g. 203.0.113.x) plus browser/OS; a GeoIP city lookup would need an external database or service | Revisit later |
| D22 | Known devices are remembered through `auth.login` audit rows (device fingerprint as target), no extra table | Audit retention (2 years) also bounds device memory | — |
| D23 | Old email address isn't notified when the login email changes | Add a "your email was changed" notice to the old address with 4B notifications | 4B |
| D24 | Account suspension service exists; LT screens use it (✅ 2A) | — | ✅ 2A |
| D25 | Smoke tests use their own database `<db>_smoke`, rebuilt every run | Earlier runs left ~240 test members in the dev database | — |
| D26 | Member page "hidden (410)" for suspended/deactivated members is enforced when public pages exist | No public member pages until Phase 3 | 3B |
| D27 | Membership tab shows join/expiry dates only; renewals and reminders come with 2C | Scope | 2C |
| D28 | Import: an unknown category is a row error (not created automatically) | Avoids typo categories ("Interiors" vs "Interior"); the LT adds categories first | Revisit if the owner prefers auto-create |
| D29 | Import template is a CSV (opens in Excel); XLSX uploads are accepted | No spreadsheet-writing library needed | — |
| D30 | XLSX read with `read-excel-file` + CSV with `papaparse`, not `exceljs` | exceljs pulls `unzipper` with a high-severity Zip Slip advisory | — |
| D31 | Dev DB has ~248 leftover smoke-test members; `pnpm db:reset --yes` cleans it | Destructive: waiting for the owner's OK | Owner |
| D32 | "Expired" covers every past expiry (the status list has no post-grace value); grace only matters for auto-hide | FR-MSHIP-009 (auto-hide / LT choice after grace) is 4C with reminders | 4C |
| D33 | The "dates never public" test (FR-MSHIP-004) is written with the public-profile service | No public pages yet | 3G |
| D34 | Member list (FR-MEM-004) has no membership-status filter or expiry sort; `/lt/membership` covers both | Avoids two lists doing the same job | Revisit if the LT asks |
| D35 | No `teams.termEnd` job: current/upcoming/past come from the dates (IST) in every query, so a term ends by itself (FR-TEAM-007) | Nothing to write daily; public-page revalidation at term end joins the revalidate queue in 6C | 6C |
| D36 | The Leadership Team card shows LT terms (read-only, link to /lt/terms); it can't take team assignments, be renamed or archived | LT roles live in lt_terms only (no duplicate data) | — |
| D37 | Smoke "team role → 403" checks existing LT pages; `/lt/visitors` is added when it exists | Route arrives in 5D; rule covered by integration test | 5D |
| D38 | Service worker is ~60 hand-written lines (`public/sw.js`) instead of Serwist | Needs no precache manifest: app HTML is never cached (privacy on shared phones), only hashed static assets at runtime plus one offline page; no build plugin or dependency | Revisit if offline editing (draft queue) needs background sync |
| D39 | Screen transitions use the browser View Transitions API from a small shell hook, not Next's `experimental.viewTransition` | That flag switches the app to experimental React in production | Revisit when stable |
| D40 | Splash screens cover current iPhones (9 sizes); iPads get the plain background colour | 99% of members open on phones | — |
| D41 | Uploads go through the app (`POST /api/media`) and are processed straight away, not browser → signed URL → `media` worker | Size and type are enforced before anything is stored, no public S3 endpoint/CORS for browsers, and the editor gets the result at once (~1 s for a phone photo). The `media` queue stays free for heavier jobs | Revisit if uploads get slow on the VPS |
| D42 | Media served through `/media/…` by the app (access check for drafts, immutable cache for public) | No Cloudflare (Q15): one origin, private drafts without signed URLs | Phase 8 (put a cache/CDN in front if needed) |
| D43 | No ClamAV on this PC: PDFs accepted unscanned only with `UPLOADS_SKIP_PDF_SCAN=1` (local); production runs clamd and refuses PDFs if it's missing | ClamAV needs ~300 MB of signatures and a daemon | Phase 8 |
| D44 | HEIC: iPhones send JPEG through the browser; a true HEIC (HEVC) file gets a clear message (the bundled image library reads AVIF but not HEVC) | Patent-encumbered decoder isn't in sharp's prebuilt binaries | Revisit if members hit it |
| D45 | Hero shows name, business, category and city read-only ("ask the LT"); members edit designation, tagline and images | Those fields belong to the membership record (directory, categories) and aren't versioned with the draft | Revisit if members ask to edit their business name |
| D46 | Section content is stored in the profile's typed columns (and `services`), not `profile_sections.content`; `profile_sections` keeps visibility/order and content for optional sections without columns (3D) | One source of truth for the public page, directory and structured data | — |
| D47 | Services reorder with up/down buttons; sections and gallery use the drag handle (also arrow keys) | Buttons work everywhere; drag added where lists are long | — |
| D48 | Rich text sanitised on the server with `sanitize-html` (allow-list), not DOMPurify | Runs in Node without a DOM; the public page renders the stored, already-clean HTML (sanitised again at render in 3G) | 3G |
| D49 | Gallery albums (FR-SITE-008) not built: one ordered gallery with captions | Members have at most 30 items; albums add a screen for little gain | Revisit if members ask |
| D50 | UPI QR image is drawn on the public page (3G, `qrcode` is installed); the editor stores the UPI ID only | One place renders QR codes (also FR-SITE-006) | 3G |
| D51 | FAQ is its own optional block in the order list | Placement flexible; still feeds FAQPage structured data | — |
| D52 | Testimonials stay on the draft profile and show once approved (moderation), not via publish; versions keep the approved list for history only | Approval would otherwise need a re-publish to show | — |
| D53 | The member page component is built in 3E (needed for preview); 3G adds the public route, SEO, vCard/QR routes, tracking, themes and the 410 page | One renderer for preview and public page | 3G |
| D54 | Preview runs in an iframe of `/preview/<id>` so the page's own breakpoints apply at 390 and 1280 | A scaled div can't trigger media queries | — |
| D55 | Old slugs redirect with 308 (Next.js permanentRedirect) and `/m/<id>` with 307 (redirect), not 301/302 | Same meaning for browsers and search engines; framework-native | — |
| D56 | Testimonial moderation uses `testimonials.status` directly (not `approvals` rows); the queue lists both | No duplicate state | — |
| D57 ✔ (5E: dashboard count) | Tab-bar badge for pending approvals not added yet; the LT dashboard shows the count | Badge counts land with the LT dashboard work | 5E |
| D58 | Approval/rejection emails to the member come with notifications | Email templates and queue in 4B | 4B |
| D59 | Hidden (suspended/deactivated) and unknown member pages answer 404 with a polite page and noindex, not 410 | Next.js pages can't send 410; search engines drop both | Revisit in 6A/Phase 8 (proxy rule) if 410 matters |
| D60 | Layout variants "spotlight" and "compact" (FR-SITE-013) not built; one layout + member accent colour | One polished layout first; variants need design sign-off | Revisit with the owner |
| D61 ✔ | (resolved 2026-12-10: owner approved Lighthouse CI; measured in 6D) | — | — |
| D62 | Public pages are cached data inside a dynamic route (host-based chapter lookup), not full-page ISR | Same freshness rules, no stale chapter mix-ups; full ISR/CDN in Phase 8 | Phase 8 |
| D63 | Email body layout comes from React Email components; only subjects read the Super Admin-editable `email_templates` so far | Editing bodies safely needs the template editor with preview (6A) | 6A |
| D64 | Security emails (codes, links, invites, new device) are sent at once, not queued; they're logged in the same table | A queue adds seconds to a login code; Better Auth already sends only to active accounts | — |
| D65 | Changing a login email doesn't clear the "not reachable" flag automatically yet | Flag clears when the LT edits an invited member's email; self-service change comes with 6A settings | 6A |
| D66 | The LT dashboard "failed emails" count comes with the LT dashboard | FR-NOTIF-009 data is in place (`notification_log`) | 5E |
| D67 | The LT gets one daily summary email listing every reminder, not one email per member | Same information, less inbox noise | — |
| D68 | After grace with auto-hide off, nothing changes automatically; the LT uses On hold / Deactivate (FR-MSHIP-009) | A prompt for the LT joins the LT dashboard | 5E |
| D69 | Push on iPhone works only from the installed app (iOS 16.4+ rule); the settings screen says so | Apple's restriction | — |
| D70 | Push is tested against a local HTTPS fake push service (real browser services need the public domain) | Phase 8C verifies with real phones | Phase 8C |
| D71 | Home page images (about, directors, events) hotlink the current lvbpluto.com files; the editor takes https links | Image upload for chapter blocks needs the media flow for chapter (not member) owners | 6A / Phase 8 migration copies them |
| D72 | "Request a seat" requests are stored as enquiries (kind `visit`) with no email yet | LT inbox, emails and the join form are 5C | 5C |
| D73 | Directory search limit is a constant (60 per minute per IP) | Owner can tune it once settings get a UI | 6A |
| D74 | Only crawlers verifiable by reverse DNS (Google, Bing, Apple, Yandex) skip the search limit; AI crawlers that publish IP lists don't | They can still read every page; only the search endpoint is limited | — |
| D75 | Status changes made by the daily job (hide after grace) refresh public lists within the hour (cache safety net) | Worker-side revalidation is 6C | 6C |
| D72 ✔ | (resolved in 5C) visit/join requests now email the LT and appear in `/lt/visitors` | — | — |
| D76 | A bounce at a plain recipient address (no account, e.g. a shared chapter inbox) isn't flagged automatically; accounts are | Addresses are set by the Super Admin; 6A settings can show their send log | 6A |
| D77 | **Owner decision 2026-12-09:** email delivery will be configurable by the Super Admin (admin email settings option) | Build with the 6A settings screens; local smoke email timeouts under heavy CPU load are not code faults | 6A |
| D63 ✔ | (resolved in 6A) every email's subject, preview and text come from the editable copy | — | — |
| D73 ✔ | (resolved in 6A) Settings → Security → directory searches per minute | — | — |
| D77 ✔ | (built in 6A) Settings → Email delivery: server / SMTP / SES, sealed secrets, send test | — | — |
| D80 | Settings with no feature behind them are not shown: time zone and date format (fixed IST, DD MMM YYYY), layout choice and custom accent (D60), footer text, chapter footer toggle, self-registration (not built), separate approval switches for slugs and testimonials (always on), member session length (fixed 30 days), admin IP allow-list, backup schedule/retention and audit retention (Phase 8 server), data deletion request (anonymise a member), chapter logo/favicon upload | **Recommended:** add each only when its feature is built; deletion request in Phase 7, backups and IP allow-list in Phase 8 | No switches that do nothing | 7 / 8 |
| D81 | **Owner decision 2026-12-09:** login is email (or mobile) + password only; email-code and magic-link login removed | Simpler, familiar; "Forgot password" covers lost access | — |
| D82 | Email secrets (SMTP password, SES key) are encrypted with a key derived from BETTER_AUTH_SECRET | **Recommended keep.** Rotating that secret means re-entering them in Settings → Email delivery (the screen says they're stored encrypted) | Database copies never expose them | Phase 8 runbook |
| D83 | The sender address in Settings → Notifications is used as From for every email | In production it must be an SES-verified address on the chapter domain (Phase 8C) | — | 8C |
| D84 | The site's settings are cached in Redis for up to an hour and dropped on every change | Changes apply at once; a direct SQL edit to `settings` needs `pnpm db:reset` or a Redis key delete | — | — |
| D85 | Google's Rich Results Test is a Google web page: the owner runs it (paste a member page's source in the "Code" tab); here the JSON-LD is type-checked with schema-dts and tested for shape and privacy | **Recommended:** owner runs it once now and again on the live site (8C) | — | Owner / 8C |
| D86 | FAQ structured data is output, but Google shows FAQ rich results only for government and health sites since 2023; reviews on a business's own page are "self-serving" and not shown as stars | Keep both: valid schema.org, used by AI answers and other engines; no harm | — | — |
| D87 | **Open:** intermittent React hydration warning (#418) on public pages, only during full smoke runs while other tests edit pages; not reproducible alone (dev and production, 30+ loads) | Investigate in 6D with React's full error output; real visitors don't edit pages mid-load | — | 6D |
| D75 ✔ | (resolved in 6C) the daily membership job queues a refresh of public lists | — | — |
| D88 | IndexNow is off until `INDEXNOW_KEY` is set; search engines can't reach localhost | **Recommended:** set a key at go-live (Phase 8C); the job and key file are ready | — | 8C |
| D89 | Cloudflare purge-by-URL is not built (owner: no Cloudflare for now); it slots into the `revalidate` job | Phase 8 if Cloudflare is used | — | 8 |
| D90 | "Analytics ID" removed from Settings → SEO: third-party analytics need cookies and a tracking script, which FR-APP-012 (no cookies) rules out; Insights (5D) covers page analytics | **Recommended:** leave out | — | — |
| D91 | **Owner decision 2026-12-10:** the "member page JS ≤ 70 KB" budget is impossible with React + Next.js (framework alone 103 KB); budget is now framework + ≤ ~35 KB own code, **≤ 140 KB compressed** (measured 125–130 KB) | — | — |
| D92 | **Owner decision 2026-12-10:** performance ≥ 90 is a hard local gate on `/members` (100); home (71) and member pages (81) are local warnings, and their official gate is Google PageSpeed Insights on the live server — under 90 there means more work before launch. SEO 100, accessibility ≥ 95, best practices ≥ 95, CLS < 0.1 and the script budget are hard gates everywhere | — | 8C |
| D94 | Privacy notice `/privacy` is a **draft** written to DPDP Act 2023 basics (what's public or private, why, how long, your rights, contact) | **Recommended:** owner approves the wording, ideally after a lawyer's read, before go-live; replace the contact line with the chapter's grievance contact | owner | 7B |
| D95 | Backups are encrypted with `BACKUP_ENCRYPTION_KEY`; lose it and no backup can be restored | **Recommended:** production gets its own key in Phase 8, stored in the owner's password manager as well as on the server | owner | 8 |
| D96 | Deleting a member's data anonymises them (rows kept as "Deleted member N") instead of deleting rows, so the audit log and chapter history stay consistent; backups age out in 30 days | **Recommended:** keep (DPDP allows records needed for legal and audit duties) | — | — |
| D97 | Production image needs the `mysqldump` and `mysql` client tools for the backup job and the restore script | Add `mysql-client` to the Dockerfile in 8A | — | 8A |
| D100 | Email-code login restored (owner, 2026-12-14), replacing D81: "Password / Email me a code" switch on /login; 6-digit code, 10 min, 5 tries, hashed; 3 codes per account and 20 per IP per 15 min; wrong codes count towards the lockout. Accounts with 2FA never get a code and a code can't open them (session hook). A code activates an invited account (no password needed; privacy notice asked at /consent). The plugin's HTTP endpoints return 404: codes only go through the login page's Server Actions | Done, live | — | 8C |
| D99 | Speed pass after 7A (owner, 2026-12-10). Done:<br>• system font for the Hindi tagline (−120 KB);<br>• AVIF for optimized photos;<br>• app stylesheet kept off public pages;<br>• slider photos load one at a time;<br>• hero capped at 2× density, quality 60;<br>• lazy QR images.<br>Page weight: home 514 → 290 KB, member page 434 → 273 KB, member page LCP 3.7 → 0.8 s. Local scores are too noisy on this loaded PC to judge (TBT swings 80 → 1,180 ms on an unchanged page). AVIF is slow to encode the first time (about 3 s per photo, then cached) | **Recommended:** after each deploy, warm the image cache (one scripted visit of the main pages); judge speed with PageSpeed Insights on the server (D92) | — | 8C |
| D98 | Public pages are rendered per request (`no-store`) because the chapter is looked up by host; static/ISR would need a database during `next build` (blocks building on CI) | **Recommended:** a 60-second micro-cache of logged-out public HTML at the proxy, in Phase 8 (plan updated); data is already cached in the app, local TTFB about 0.1 s | — | 8C |
| D93 | `pnpm audit` (all deps): 2 moderate advisories in development tools only (esbuild via drizzle-kit; glob via @lhci/cli → chrome-launcher, needs `{` in a path) — nothing shipped to the site | Recheck at Phase 8A | 8A |
| D87 | (update 2026-12-10, 7B) Hydration error #418 reproduced 1 time in 90 page loads (once on `/`, once on a member page). React recovers by redrawing that part in the browser; visitors see no error. A production build hides the details. **Severity low.** | Investigate with a dev build if it shows up in the owner walkthrough or on staging | — | 8B |
| D87-old | (update 2026-12-10) the hydration warning did not recur in the last four full smoke runs; keep watching in Phase 7 | — | 7 |
| D79 | Audit CSV cells starting with `= + - @` get a leading `'` so Excel can't run them as formulas | Recommended keep: standard CSV-injection guard; the value is still readable | — |
| D78 | "Visitors" counts a person once per day (the visitor hash changes daily; no cookies) | Cross-day tracking would need cookies/IDs, ruled out by FR-APP-012 | — |
| A2 | App uses the chapter brand navy/gold | Shared brand | — |
| — | Reserved slugs `leadership`, `gallery`, `chapter`, `dev` | Added to FR-SLUG-003 | — |
| Later | Multilingual sections, custom domains, WhatsApp alerts, fee records, built-in booking | Out of scope | — |
