# 01 — Architecture

## System overview

```
Visitors / Google / AI crawlers ──► Cloudflare (DNS, CDN, WAF, TLS)
Members / LT / Super Admin (PWA) ─┘          │
                                             ▼
                                  VPS (Mumbai) — Coolify
                     ┌──────────────────────────────────────────┐
                     │  web: Next.js 15 (standalone, Node)      │
                     │   • (public) static/ISR pages            │
                     │   • (app) member PWA, (lt), (admin)      │
                     │   • Server Actions + Route Handlers      │
                     │  worker: BullMQ worker (Node)            │
                     │   • email, image processing, cron jobs   │
                     │  MySQL 8          Redis 7                │
                     └──────────────────────────────────────────┘
                                │                 │
                       Cloudflare R2 (media)   Amazon SES (email)
```

## Rendering strategy

| Surface | Rendering | Cache |
|---|---|---|
| Member page `/[slug]` | Static generation, on-demand ISR (`revalidatePath`/`revalidateTag` on publish, status change, setting change) | Next.js data cache + Cloudflare edge cache (`s-maxage`, purge on revalidate) |
| Directory, category pages, home | Static + on-demand ISR | Same |
| `sitemap.xml`, `robots.txt`, `llms.txt` | Route handlers, revalidated with tag `sitemap` | Same |
| App, LT, Admin | Dynamic server components, `noindex` | No CDN cache (`private`) |

Public pages contain only small client islands (`QuickActions`, `EnquiryForm`, `ShareButton`). The editor and dashboards never load on public routes.

## Layering rules

1. **Routes** (`src/app/**`): thin; call services; no direct DB access in components.
2. **Server Actions / Route Handlers** (`src/server/actions`, `src/app/api`): validate input with Zod → `requirePermission()` → call service → return typed result.
3. **Services** (`src/server/services/*`): business logic per module; the only place that writes to the DB; emit audit events and enqueue jobs. Mutating services take the `actor` and call `requirePermission()` themselves, so no caller can skip the check (defence in depth; the action layer translates `ForbiddenError` into a 403 result).
4. **Data access** (`src/db`): Drizzle schema and query helpers; schema files are the single source of truth for columns.
5. **Jobs** (`src/jobs`): BullMQ processors; run in the `worker` process.

## Folder structure

```
src/
  app/
    (public)/            page.tsx (home), [slug]/, members/, visit/, join/, m/[id]/
    (auth)/              login/, invite/[token]/, forgot-password/, reset-password/[token]/
    (app)/app/           member PWA: page/, enquiries/, insights/, profile/, share/
    (lt)/lt/             members/, approvals/, membership/, teams/, visitors/, announcements/, analytics/, audit/, terms/
    (admin)/admin/       settings/[group]/, system/
    api/                 webhooks/ses/, uploads/, vcard/[id]/, qr/[id]/, health/
    sitemap.ts  robots.ts  llms.txt/route.ts  manifest.ts
  components/ui/         design-system primitives (design.md)
  components/site/       public page sections
  components/app/        editor and dashboard components
  server/
    auth/                Better Auth config, session helpers
    rbac/                permissions.ts, requirePermission.ts
    services/            members, profiles, slugs, approvals, membership, teams, enquiries, notifications, settings, seo, analytics, audit, media
    actions/             server actions per module
  db/schema/             one file per domain (users.ts, members.ts, profiles.ts, …)
  jobs/                  queues.ts, processors/*.ts, schedules.ts
  emails/                React Email templates
  lib/                   env.ts (Zod-validated), r2.ts, ses.ts, redis.ts, rate-limit.ts, sanitize.ts
drizzle/                 migrations
html/                    owner's chapter website template (design source for the public site only)
tests/ unit/ integration/ e2e/ smoke/
```

## Key decisions

- **Next.js over Laravel:** chosen by the owner; ISR gives pre-built HTML with instant refresh on publish, which serves the main goals (SEO, speed).
- **VPS + Coolify over Vercel:** Vercel Hobby is non-commercial only; a VPS hosts MySQL, Redis and the worker on one server at low cost.
- **Single-tenant now, tenant-ready:** every chapter-scoped table has `chapter_id`; one chapter row seeded (see 04).
- **Separate worker process:** emails, image processing and scheduled jobs never block web requests.
