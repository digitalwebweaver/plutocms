# LVB Pluto — Chapter Member Microsite CMS

Chapter website + one-page member microsites + a member/LT/Super Admin PWA. Next.js 15, TypeScript, MySQL 8 / MariaDB (Drizzle), Redis/BullMQ.

Project rules: [CLAUDE.md](CLAUDE.md). Current state: [dev/CURRENT-STATUS.md](dev/CURRENT-STATUS.md). Plan: [plan/](plan/). Requirements: [requirements/](requirements/). Design: [design.md](design.md). Public-site template: [html/](html/).

## Requirements

- Node.js 22+
- pnpm 11 (`corepack enable`)
- Database: XAMPP MariaDB 10.4+ (or MySQL 8) with database `plutocms`, `utf8mb4_unicode_ci`
- Redis, Mailpit, MinIO: native binaries (set up in 0D) or Docker (`docker compose up -d`)

## Setup

```bash
pnpm install                       # also installs the Husky pre-commit hook
cp .env.example .env.local
# Start XAMPP MySQL (E:\xampp\mysql_start.bat), then once:
#   CREATE DATABASE plutocms CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
pnpm services:start                # Redis :6379, Mailpit :1025/:8025, SeaweedFS S3 :8333
pnpm db:migrate && pnpm db:seed    # (pnpm db:seed:test adds test accounts)
pnpm storage:init                  # create media + backups buckets
pnpm worker:dev                    # in a second terminal
pnpm exec playwright install chromium   # once, for e2e/smoke tests
pnpm dev                           # http://localhost:3000
```

## Commands

| Command | Does |
|---|---|
| `pnpm dev` | Dev server |
| `pnpm build` / `pnpm start` | Production build / serve it |
| `pnpm typecheck` | `tsc --noEmit` |
| `pnpm lint` | ESLint (Next + typescript-eslint strict) |
| `pnpm format` | Prettier |
| `pnpm test:unit` | Vitest (`tests/unit`) |
| `pnpm test:e2e` | Playwright, mobile 390px + desktop 1280px |
| `pnpm test:smoke` | Build, boot, visit `tests/smoke/routes.ts`, run `@smoke` specs. `BASE_URL=https://… pnpm test:smoke` checks a deployed server |

| `pnpm test:int` | Integration tests against MariaDB, Redis, S3 and Mailpit (recreates `<db>_test`) |
| `pnpm test:design` | Design gallery checks on the dev server (:3101) |
| `pnpm db:generate` / `db:migrate` / `db:check` / `db:studio` | Migrations; `db:check` fails on schema drift |
| `pnpm db:seed` / `db:seed:test` | Idempotent seed / plus test accounts |
| `pnpm services:start` / `:stop` / `:status` | Local Redis, Mailpit, SeaweedFS (no Docker) |
| `pnpm worker:dev` | BullMQ worker with reload |
| `pnpm job:run system.ping` | Enqueue a job and wait for the worker |
| `pnpm mail:test [to]` | Send a test email (see http://localhost:8025) |
| `pnpm storage:init` | Create the S3 buckets |
| `GET /api/health` | `{ status, db, redis }`, 503 when a dependency is down |

## Route groups

| Group | URL | Who |
|---|---|---|
| `(public)` | `/`, `/<slug>`, `/directory` … | Everyone |
| `(auth)` | `/login`, `/invite/…` | Guests |
| `(app)` | `/app` | Members (incl. LT) |
| `(lt)` | `/lt` | Leadership Team |
| `(admin)` | `/admin` | Super Admin |
