# Chapter Member Microsite CMS

A CMS for a business-networking chapter website that gives every member a one-page, SEO-optimised business microsite (desktop site + mobile e-visiting card) at `chapterdomain.com/<slug>`, managed through a role-based PWA for members, the Leadership Team (LT) and a Super Admin.

**Stack:** Next.js 15 (App Router) + TypeScript · Tailwind CSS + shadcn/ui · MySQL 8 in production / MariaDB 10.4 (XAMPP) locally, utf8mb4 + Drizzle ORM · Better Auth · BullMQ + Redis · Cloudflare R2 · React Email + Amazon SES · Serwist (PWA) · Zod + React Hook Form · Sentry · Vitest + Playwright · Docker on a VPS (Mumbai) via Coolify, behind Cloudflare.

**Start here:** read `dev/CURRENT-STATUS.md` first, every session.

**Requirements:** `requirements/` is the authoritative requirements layer. Every feature traces to a requirement ID (e.g. `FR-AUTH-003`). If something is not in `requirements/`, it is out of scope until the owner adds it.

**Plan:** `plan/00-overview.md` (stable docs) · `plan/10-phase-roadmap.md` · `plan/phases/phase-N-*.md` (sub-phase specs). **Design:** `design.md` (tokens) · public site = owner's template in `html/` · logged-in app (no template) = `plan/11-app-experience.md` (native-app feel on mobile).

## Local environment (this machine)

- Windows 10, Git Bash + PowerShell, Node 22, pnpm 11. **No Docker:** don't block on it. `docker-compose.yml` stays for CI and other machines.
- **Database = the owner's XAMPP MariaDB 10.4.32** (`E:\xampp`, port 3306, user `root`, no password, database `plutocms`, `utf8mb4_unicode_ci`). Start it with `E:\xampp\mysql_start.bat` or the XAMPP control panel. Production stays MySQL 8, so all SQL must run on both (rules in `plan/02-data-model.md` § Compatibility).
- Redis (winget redis-windows), Mailpit (winget) and **SeaweedFS** (`.tools/weed.exe`, S3 stand-in for R2; MinIO no longer publishes binaries) run as native Windows processes: `pnpm services:start | services:stop | services:status` (`scripts/services.ps1`, data in `.data/`). Ports: Redis 6379, Mailpit SMTP 1025 / UI http://localhost:8025, S3 8333.
- Uploads: no ClamAV locally, so `.env.local` has `UPLOADS_SKIP_PDF_SCAN=1` (never in production). Regenerate app icons/splash screens with `pnpm pwa:assets`.
- Worker: `pnpm worker:dev`. Check a job end to end: `pnpm job:run system.ping`. Test email: `pnpm mail:test`. Invite a new member: `pnpm user:invite <email> "<name>" "<business>"` (prints the link locally; the email is in Mailpit).
- Scripts run with `tsx --tsconfig tsconfig.scripts.json` (modern JSX for email templates; `tsconfig.json` must keep `"jsx": "preserve"` for Next.js). Vitest sets `oxc.jsx.runtime: 'automatic'` for the same reason.
- Modules that read request state (`next/headers`) carry `import 'server-only'`; plain DB logic lives in `src/server/services/*` so scripts and tests can import it.
- **Ports:** other apps on this machine may hold `:3000`. Never stop or reuse them. Project ports: `pnpm dev` / `pnpm start` **3005** (matches `BETTER_AUTH_URL` in `.env.local`), smoke server `3100`, design/dev test server `3101` (Playwright passes the matching `BETTER_AUTH_URL`). Phone testing over Wi-Fi: add `http://<PC IP>:3005` to `TRUSTED_ORIGINS`.
- **Test accounts** (after `pnpm db:seed:test`): `admin@test.local`, `president@test.local`, `vp@test.local`, `secretary@test.local`, `treasurer@test.local`, `member.published@test.local` (mobile 98240 12345), `member.draft@test.local`, `member.suspended@test.local`; password `Pluto-Test-2026!` (test-only, `tests/fixtures/users.ts`). Plus `member.link1@` / `member.link2@test.local`. **2FA:** `admin@`, `president@`, `vp@`, `treasurer@` have 2FA; add this to an authenticator app to log in as them: `otpauth://totp/LVB%20Pluto:test?secret=JRLEEUDMOV2G6VDFON2FI33UOBJWKY3SMV2EWZLZGIYDENSYLFNA&issuer=LVB%20Pluto` (recovery codes `TEST0-CODE0` … `TEST9-CODE9`; or switch "Require 2FA" off on `/admin`). `secretary@` has no 2FA (tests forced setup).
- `pnpm test:smoke` runs `pnpm check:imports` and rebuilds a separate `plutocms_smoke` database every run (dev DB untouched) and starts the worker next to the server; Playwright refuses to run against any other database. Queue keys are prefixed per database. `pnpm db:reset --yes` drops and rebuilds the dev DB with the test roster.
- Smoke tests send a per-run `X-Forwarded-For`; the app trusts only the last hop (added by our reverse proxy).
- Keep momentum: a blocked port or missing tool gets a workaround and a note in `dev/CURRENT-STATUS.md`, not a pause.

## Cross-cutting rules (always enforced)

1. **Architecture-first.** Build on the architecture set up in Phase 0 (`plan/01-architecture.md`). No feature work before Phase 0 is done. Respect route groups, the service layer and the permission layer; don't bypass them.
2. **Schema/code column sync.** Drizzle schema in `src/db/schema/*` is the single source of truth. Before writing any query, model or form field, check the column name against the schema file and the latest migration in `drizzle/`. Never hand-edit the DB without a migration. Run `pnpm db:check` after schema changes.
3. **Security.** Validate all input with Zod on the server; use Drizzle query builders or parameterised SQL only (never string-concatenated SQL); escape output and sanitise rich text (no `dangerouslySetInnerHTML` without DOMPurify); enforce authentication and authorisation on the server in every Server Action, Route Handler and page loader via `requirePermission()`; keep secrets in env vars only; validate and re-encode uploads; run `pnpm audit` when adding dependencies. See `requirements/13-non-functional.md` and `plan/05-security.md`.
4. **Design consistency.** Every screen follows `design.md`. Reuse components from `src/components/ui` and `src/components/site`; no one-off colours, spacing or fonts outside the tokens.
5. **Premium design standard.** Refined spacing, clear hierarchy, careful typography, considered states (loading, empty, error, success) and interaction detail. Never a basic or templated look.
6. **Responsive everywhere.** Every page works on mobile (360px), tablet and desktop. Light theme, mobile-first.
7. **Scope awareness.** Build only what the current sub-phase specifies. Anything else goes into "Open decisions / things to revisit" in `dev/CURRENT-STATUS.md` instead of being built.
8. **Smoke-test after every feature.** Before marking a sub-phase done: `pnpm build` succeeds, `pnpm start` boots, key routes load without errors, and the feature's happy path works end to end (`pnpm test:smoke`). Record the result in `dev/SESSION-LOG.md`. No passing smoke test = not done.

## Local-only development

- **Everything is built and tested on this machine.** No git commits or pushes until the owner says development is complete (Phase 7 sign-off); the first commit happens in Phase 8A. The git repo exists only for local diffs.
- Anything that needs a public URL, the real domain, real email, Cloudflare, R2, SES, CI or a server belongs to **Phase 8 — Deployment and migration** (`plan/phases/phase-8-deployment-migration.md`). Don't build it earlier; note it there.

## Working rule

Work top to bottom through `plan/10-phase-roadmap.md`, one sub-phase at a time (0A, 0B, … 1A, 1B …). Phase 0 ends at 0D; Phases 1–7 are local; Phase 8 is deployment. Don't start the next phase until every sub-phase of the current one is functionally complete and its acceptance criteria and smoke test pass. **Phase 1 (auth and user management) ends at an owner sign-off checkpoint:** stop and wait for manual testing and approval before Phase 2.

## Update rule

After each sub-phase, update all three files in `dev/`:
- `dev/PROGRESS.md`: set the sub-phase status.
- `dev/CURRENT-STATUS.md`: what was built, key files, what's next.
- `dev/SESSION-LOG.md`: append a new entry at the top, including the smoke-test commands and results.
