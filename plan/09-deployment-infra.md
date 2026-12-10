# 09 — Deployment and Infrastructure

Until Phase 8 the only environment is **Local**. Staging, production, CI/CD and monitoring below are built in Phase 8 (`plan/phases/phase-8-deployment-migration.md`).

## Environments

| Env | Where | Domain | Notes |
|---|---|---|---|
| Local | XAMPP MariaDB 10.4 (:3306) + Redis for Windows (:6379), Mailpit (:1025/:8025), SeaweedFS S3 (:8333) via `pnpm services:start` (no Docker on the dev machine; `docker-compose.yml` with MinIO kept for CI/other machines) | `localhost:3000` (or a free port) | `pnpm dev` + `pnpm worker:dev` |
| Staging | Coolify on the VPS | `staging.<chapter-domain>` | Basic-auth protected, `noindex` |
| Production | Coolify on an **SSD Nodes VPS** (owner decision 2026-12-08; pick the data centre closest to India) | `<chapter-domain>` | CDN/edge decision pending (Q15) |

## Services on the VPS (Coolify)

- `web`: Next.js `output: 'standalone'` Docker image, health check `/api/health`
- `worker`: same image, command `node dist/worker.js`
- `mysql`: MySQL 8 with persistent volume, `utf8mb4`
- `redis`: Redis 7 with AOF persistence

External: Cloudflare (DNS, proxy, WAF, cache rules for public paths), Cloudflare R2 (media + backups buckets), Amazon SES (ap-south-1, domain verified with SPF/DKIM/DMARC), Sentry.

## CI/CD (GitHub Actions + Coolify)

1. On pull request: install → `pnpm typecheck` → `pnpm lint` → `pnpm test:unit` → `pnpm test:int` (MySQL service) → `pnpm build` → `pnpm test:smoke` → `pnpm lhci` → gitleaks → `pnpm audit --prod`.
2. On merge to `main`: Coolify pulls and builds, runs `pnpm db:migrate` as a pre-deploy step, health-checks, then switches traffic (zero downtime).
3. Staging deploys from `develop`; production from `main`.

## Environment variables (validated in `src/lib/env.ts`)

`DATABASE_URL`, `REDIS_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_MEDIA`, `R2_BUCKET_BACKUPS`, `R2_PUBLIC_URL`, `SES_REGION`, `SES_ACCESS_KEY_ID`, `SES_SECRET_ACCESS_KEY`, `MAIL_FROM`, `TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY`, `CLOUDFLARE_ZONE_ID`, `CLOUDFLARE_API_TOKEN`, `INDEXNOW_KEY`, `SENTRY_DSN`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`.

## Backups and recovery

Daily `mysqldump` → gzip → encrypted → R2 backups bucket (30 days). R2 media bucket versioning on. Restore runbook in `docs/runbooks/restore.md` (written in Phase 7A) and tested before launch.

## Monitoring

Sentry (web + worker), uptime monitor on `/` and `/api/health` with alerts to Super Admin, Coolify resource alerts, SES bounce/complaint webhook → `notification_log`.
