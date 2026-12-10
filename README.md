# LVB Pluto: Chapter Member Microsite CMS

The website and member platform for **LVB Pluto**, a business-networking chapter in Vadodara.

Every chapter member gets a one-page business microsite at `chapterdomain.com/<slug>`. On a computer it's a full website. On a phone it's a digital visiting card with WhatsApp, Call, Save-contact and Share buttons. Members update their own page from an app they install on their phone (a PWA). The Leadership Team (LT) runs the chapter from an admin panel. A Super Admin controls the whole site through settings, without code changes.

![Chapter home page](docs/screenshots/home-desktop.png)

> All screenshots use the fictional test roster (`pnpm db:seed:test`), not real member data.

---

## Contents

- [What it does](#what-it-does)
- [Screenshots](#screenshots)
- [Who uses it](#who-uses-it)
- [Tech stack](#tech-stack)
- [Architecture](#architecture)
- [Getting started](#getting-started)
- [Commands](#commands)
- [Testing](#testing)
- [Project documents](#project-documents)
- [Status](#status)

---

## What it does

### For visitors and search engines
- **Chapter website:** home, about, leadership, events, gallery and contact pages, built from the chapter's own HTML template.
- **Member directory:** search by name, business or category. Each category also has its own page, such as `/members/technology-vadodara`.
- **Member microsites:** up to 14 sections each: about, services, gallery, testimonials, certificates, downloads, UPI payment QR, location and more. Visitors can download a vCard, scan a QR code and send an enquiry.
- **Visit / Join forms:** every page promotes the chapter and offers a path to attend a meeting.
- **SEO and AI search:** per-page metadata, JSON-LD (`LocalBusiness`, `Person`, `FAQPage`, breadcrumbs), sitemaps, robots rules and `llms.txt`. Short links and 301 redirects when a member's slug changes.
- **Speed:** AVIF/WebP images in responsive sizes, lazy loading and a lean CSS bundle for public pages. Tuned for mobile networks.

### For members (installable app)
- **Section-by-section editor** with an autosaved draft, live preview, publish step and version history.
- **Profile completeness meter** that points to what's still missing.
- **Media uploads:** photos are checked, re-encoded and resized; PDFs are virus-scanned (ClamAV) in production.
- **Enquiry inbox** for messages from the member's public page.
- **Insights:** page views, contact taps and enquiries over time.
- **Share tools:** QR code, WhatsApp, link copy and native share.
- **Membership card** showing validity, days left and renewal status.
- **Your data:** download everything as JSON, or ask for deletion.

### For the Leadership Team
- **Members:** add, invite, bulk import, suspend or deactivate, and edit any member's page.
- **Membership tracking:** registration and expiry dates, renewal history and automatic expiry reminders.
- **Approval queue** for slug changes and other moderated edits.
- **Visitor and join enquiries**, **announcements** to all members, **analytics** and a full **audit log**.
- **Chapter teams and LT terms**, which drive the public role badges such as "President · Nov 2026–May 2027".

### For the Super Admin
- **Site-wide settings:** branding, member page rules, membership, notifications, email delivery, roles and access, approvals, chapter home content, security, data retention and SEO.
- **Editable email templates.**
- **Security:** two-factor login enforced for privileged roles, login rate limits and a strict Content Security Policy.
- **Encrypted nightly database backups** with a tested restore runbook.

---

## Screenshots

### Public site

| Member page on desktop | Member e-card on a phone | Home on a phone |
|---|---|---|
| <img src="docs/screenshots/member-page-desktop.png" width="420"> | <img src="docs/screenshots/member-card-mobile.png" width="200"> | <img src="docs/screenshots/home-mobile.png" width="200"> |

![Member directory](docs/screenshots/directory-desktop.png)

### Member app (phone)

The logged-in app is designed to feel like a native app on a phone. It has a bottom tab bar, large tap targets and screens built around cards.

| Home | My Page editor | Share | Insights |
|---|---|---|---|
| <img src="docs/screenshots/app-home-mobile.png" width="200"> | <img src="docs/screenshots/app-editor-mobile.png" width="200"> | <img src="docs/screenshots/app-share-mobile.png" width="200"> | <img src="docs/screenshots/app-insights-mobile.png" width="200"> |

### Leadership Team and Super Admin (desktop)

![LT dashboard](docs/screenshots/lt-dashboard-desktop.png)

| Member management | Site settings |
|---|---|
| ![Members](docs/screenshots/lt-members-desktop.png) | ![Settings](docs/screenshots/admin-settings-desktop.png) |

---

## Who uses it

| Role | Area | Can do |
|---|---|---|
| Public visitor | `/`, `/<slug>`, `/members` | Browse the chapter, read member pages, send enquiries, plan a visit |
| Member | `/app` | Edit and publish their own page, read their enquiries, view insights, share |
| LT (President, VP, Secretary, Treasurer) | `/lt` | Everything a member can do, plus manage all members, memberships, approvals, visitors, announcements and analytics |
| Super Admin | `/admin` | Everything, plus site-wide settings, email templates, security and data |

Permissions are checked on the server in every page, Server Action and route handler (`requirePermission()`), never in the browser alone.

---

## Tech stack

| Layer | Choice |
|---|---|
| Framework | Next.js 15 (App Router), React, TypeScript |
| UI | Tailwind CSS, shadcn/ui-style components; the chapter's template CSS for public pages |
| Database | MySQL 8 in production, MariaDB 10.4 for local work; Drizzle ORM and migrations |
| Auth | Better Auth: email/mobile + password, TOTP two-factor, invites |
| Background jobs | BullMQ + Redis: emails, reminders, image processing, backups |
| Storage | S3-compatible: Cloudflare R2 in production, SeaweedFS locally |
| Email | React Email templates over SMTP / Amazon SES; Mailpit locally |
| PWA | Web app manifest, service worker (`public/sw.js`), install prompt, offline page, push notifications |
| Validation | Zod on the server; React Hook Form on the client |
| Testing | Vitest (unit + integration), Playwright (smoke, responsive, accessibility), Lighthouse CI |
| Hosting (planned) | Docker on a VPS in Mumbai via Coolify |

---

## Architecture

```
src/
  app/
    (public)/     chapter site, directory, member microsites  /, /members, /<slug>
    (auth)/       login, 2FA, invite and password flows        /login, /invite/...
    (app)/        member app (PWA)                             /app
    (lt)/         Leadership Team panel                        /lt
    (admin)/      Super Admin settings                         /admin
    api/          health, media, vCard, QR, tracking
  components/
    ui/           app design-system components
    site/         public-site components
  server/
    services/     business logic (plain TypeScript, used by pages, scripts and tests)
    actions/      Server Actions: validate (Zod), then authorise, then call a service
    auth/         sessions, permissions, password policy
    settings/     typed site settings and defaults
  db/schema/      Drizzle schema: the single source of truth for the database
  jobs/           BullMQ queues and processors
  emails/         React Email templates
drizzle/          SQL migrations (run on both MySQL 8 and MariaDB 10.4)
tests/            unit/, integration/, smoke/ (Playwright)
plan/, requirements/, dev/   specs, requirements and progress logs
```

Key rules followed across the codebase:
- **One path for writes:** UI → Server Action (Zod validation + `requirePermission()`) → service → Drizzle. No raw string SQL.
- **The schema is the source of truth.** Every database change is a migration; `pnpm db:check` fails on drift.
- **Safe output:** rich text is sanitised with sanitize-html; uploads are re-encoded; secrets live only in environment variables.
- **Responsive everywhere:** every screen is tested from 360 px to desktop.

---

## Getting started

### Requirements
- Node.js 22+ and pnpm 11 (`corepack enable`)
- MySQL 8 or MariaDB 10.4+ with a `plutocms` database (`utf8mb4_unicode_ci`)
- Redis, an S3-compatible store and an SMTP catcher. Either:
  - `docker compose up -d`, or
  - on Windows without Docker, the native binaries managed by `pnpm services:start`: Redis, Mailpit and SeaweedFS.

### Setup

```bash
pnpm install                         # also installs the pre-commit hook
cp .env.example .env.local           # then fill in the values
# create the database once:
#   CREATE DATABASE plutocms CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
pnpm services:start                  # Redis :6379, Mailpit :1025 / UI :8025, S3 :8333
pnpm db:migrate
pnpm db:seed:test                    # base data + fictional test accounts
pnpm storage:init                    # create the media and backups buckets
pnpm worker:dev                      # background worker, in a second terminal
pnpm dev                             # http://localhost:3005
```

The test seed creates fictional accounts (`admin@test.local`, `president@test.local`, `member.published@test.local`, …; see `tests/fixtures/users.ts`). They exist only in local test databases.

> The real chapter roster (`pnpm db:seed:real`) reads from a `roster/` folder. It holds members' personal data, so it is deliberately **not** in this repository.

---

## Commands

| Command | Does |
|---|---|
| `pnpm dev` | Development server on :3005 |
| `pnpm build` / `pnpm start` | Production build and server |
| `pnpm typecheck` / `pnpm lint` / `pnpm format` | TypeScript, ESLint, Prettier |
| `pnpm test:unit` | Vitest unit tests |
| `pnpm test:int` | Integration tests against a throwaway `<db>_test` database, Redis, S3 and Mailpit |
| `pnpm test:smoke` | Builds the app, rebuilds a `<db>_smoke` database, starts the server and worker, and runs every Playwright smoke spec |
| `pnpm lhci` | Lighthouse CI performance and accessibility budgets |
| `pnpm db:generate` / `db:migrate` / `db:check` / `db:studio` | Migrations and schema-drift check |
| `pnpm db:seed` / `db:seed:test` / `db:reset --yes` | Seed data / test roster / drop and rebuild the dev database |
| `pnpm services:start` / `:stop` / `:status` | Local Redis, Mailpit and SeaweedFS |
| `pnpm worker:dev` | Background worker with reload |
| `pnpm job:run system.ping` | Send a job through the queue and wait for the worker |
| `pnpm user:invite <email> "<name>" "<business>"` | Invite a member (prints the link locally) |
| `pnpm backup:run` / `backup:list` / `backup:restore <key> <new_db>` | Encrypted backups and restore (see [docs/runbooks/restore.md](docs/runbooks/restore.md)) |
| `pnpm pwa:assets` | Regenerate app icons and splash screens |
| `GET /api/health` | `{ status, db, redis }`; 503 when a dependency is down |

---

## Testing

- **Unit tests (Vitest):** formatting, slugs, permissions, page-editor logic, backup encryption and more.
- **Integration tests:** real database, queue, storage and mail. Cover members, publishing, enquiries, notifications, membership, privacy export and anonymisation.
- **Smoke tests (Playwright):** against a production build, at phone (390 px) and desktop (1280 px) sizes. They cover:
  - login and 2FA;
  - invites;
  - editing and publishing;
  - slug approvals;
  - enquiries and reminders;
  - settings, security headers and SEO output;
  - PWA install;
  - an axe accessibility sweep;
  - a responsive sweep at six widths.
- **Lighthouse CI:** performance, accessibility, best-practice and SEO budgets for the public pages.

---

## Project documents

| Where | What |
|---|---|
| [requirements/](requirements/) | Authoritative requirements. Every feature traces to an ID such as `FR-AUTH-003` |
| [plan/](plan/) | Architecture, data model, security, SEO, testing and the phase roadmap |
| [design.md](design.md) | Design tokens: colours, type, spacing |
| [dev/](dev/) | Progress, current status and session log |
| [docs/runbooks/](docs/runbooks/) | Operations runbooks |
| [CLAUDE.md](CLAUDE.md) | Project rules and the local environment |

---

## Status

Phases 0–7 (foundation, auth, members, microsite editor, enquiries, chapter site and LT panel, settings/SEO/performance, launch readiness) are built and tested locally. User acceptance testing is under way. **Phase 8, deployment and data migration to the production server, comes next.** See [dev/PROGRESS.md](dev/PROGRESS.md).
