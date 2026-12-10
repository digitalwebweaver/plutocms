# Plan Overview — Chapter Member Microsite CMS

## What it is

A Next.js application that powers a business-networking chapter's website. It gives every member a one-page, SEO- and AEO-optimised microsite at `chapterdomain.com/<slug>` (desktop website + mobile e-visiting card), edited through an installable PWA. The Leadership Team manages members, membership dates, teams and approvals; a Super Admin runs the whole site through settings.

## Modules

| Module | Requirements |
|---|---|
| Auth and user management | `requirements/01-auth-user-management.md` |
| Member management and onboarding | `requirements/02-member-management.md` |
| Member microsite (public page) | `requirements/03-member-microsite.md` |
| Member app and editor (PWA) | `requirements/04-member-app-editor.md` |
| Slugs and URLs | `requirements/05-slugs-urls.md` |
| Chapter site and directory | `requirements/06-chapter-site-directory.md` |
| LT admin panel | `requirements/07-lt-admin-panel.md` |
| Membership tracking | `requirements/08-membership-tracking.md` |
| Chapter teams and badges | `requirements/09-chapter-teams-badges.md` |
| Enquiries and notifications | `requirements/10-enquiries-notifications.md` |
| Super Admin settings | `requirements/11-super-admin-settings.md` |
| SEO and AEO | `requirements/12-seo-aeo.md` |
| Non-functional | `requirements/13-non-functional.md` |
| Roles and permissions | `requirements/14-user-roles-permissions.md` |

## Stack

| Layer | Choice |
|---|---|
| Framework | Next.js 15 (App Router), React 19, TypeScript (strict) |
| UI | Tailwind CSS, shadcn/ui, tokens from `design.md` |
| Database | MySQL 8 in production; MariaDB 10.4 (XAMPP) for local development; utf8mb4 / `utf8mb4_unicode_ci`; Drizzle ORM (mysql dialect) + drizzle-kit migrations |
| Auth | Better Auth (email/password, TOTP 2FA with emailed backup code; OTP / magic-link login removed, D81), custom RBAC layer |
| Jobs | BullMQ + Redis (worker process), cron via BullMQ repeatable jobs |
| Storage | Cloudflare R2 (S3 API), `sharp` for image processing |
| Email | React Email + Amazon SES |
| PWA | Serwist |
| Validation / forms | Zod, React Hook Form |
| Monitoring | Sentry, uptime monitor |
| Testing | Vitest (unit/integration), Playwright (E2E + smoke), Lighthouse CI |
| Hosting | Docker on a VPS (Mumbai) via Coolify; Cloudflare DNS/CDN/WAF |
| Package manager | pnpm |

## Table of contents

1. [01-architecture.md](01-architecture.md): system architecture, rendering strategy, folder structure
2. [02-data-model.md](02-data-model.md): tables, columns, relations, indexes
3. [03-modules-features.md](03-modules-features.md): module map to routes and services
4. [04-auth-user-management.md](04-auth-user-management.md): auth, RBAC, account lifecycle, tenancy strategy
5. [05-security.md](05-security.md): security controls
6. [06-seo-aeo.md](06-seo-aeo.md): SEO/AEO implementation
7. [07-design-responsive.md](07-design-responsive.md): design system setup, responsive rules
8. [08-testing.md](08-testing.md): test strategy and smoke tests
9. [09-deployment-infra.md](09-deployment-infra.md): infrastructure, CI/CD, backups
10. [10-phase-roadmap.md](10-phase-roadmap.md): phases, sub-phases, sequencing, open decisions
11. [11-app-experience.md](11-app-experience.md): logged-in PWA design: native-app feel, shell, screens

Phase specs: `plan/phases/phase-0-foundation.md` … `phase-7-launch.md` (local development) and `phase-8-deployment-migration.md` (deployment, outline). Requirements: `requirements/`. Design: `design.md`.
