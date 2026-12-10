# 03 — Modules and Features

| Module | Routes | Service(s) | Jobs | Requirements |
|---|---|---|---|---|
| Auth | `(auth)/*`, `/app/profile/security` | `auth`, `rbac` | security emails | FR-AUTH-001–016, ROLE-001–008 |
| Members | `/lt/members/*` | `members`, `import` | bulk import, invite emails | FR-MEM-001–011 |
| Microsite | `/[slug]`, `/api/vcard/[id]`, `/api/qr/[id]` | `public-profile`, `seo` | revalidation | FR-SITE-001–019 |
| Editor / PWA | `/app/*` | `profiles`, `media`, `versions`, `analytics` | image processing | FR-APP-001–017 |
| Slugs | `/app/profile/slug`, `/m/[id]`, middleware redirects | `slugs` | — | FR-SLUG-001–008 |
| Chapter site | `/`, `/members/*`, `/visit`, `/join` | `chapter-content`, `directory` | revalidation | FR-CHAP-001–007 |
| LT panel | `/lt/*` | `approvals`, `announcements`, `analytics`, `audit` | announcement fan-out | FR-LT-001–010 |
| Membership | `/lt/membership`, member Home card | `membership` | daily expiry job | FR-MSHIP-001–010 |
| Teams | `/lt/teams` | `teams` | daily term-end job | FR-TEAM-001–011 |
| Enquiries and notifications | enquiry form, `/app/enquiries`, `/lt/visitors`, `/api/webhooks/ses` | `enquiries`, `notifications` | email queue, SES webhook | FR-NOTIF-001–013 |
| Settings | `/admin`, `/admin/settings/[group]` | `settings` | revalidation | FR-SET-001–015 |
| SEO/AEO | `sitemap.ts`, `robots.ts`, `llms.txt`, metadata | `seo` | IndexNow ping | FR-SEO-001–017 |

## Scheduled jobs

| Job | Schedule (IST) | Does |
|---|---|---|
| `membership.daily` | 07:00 daily | Recompute membership status; send 30/7/0-day reminders (once per period); apply grace-period auto-hide if enabled |
| `teams.termEnd` | 00:15 daily | Move ended assignments to past; end LT terms; revalidate affected pages |
| `analytics.rollup` | 01:00 daily | Roll `page_events` into `page_event_daily`; purge raw events older than 90 days |
| `versions.prune` | 02:00 daily | Keep last 10 `profile_versions` per member |
| `backup.db` | 03:00 daily | mysqldump → R2 (backups bucket), 30-day retention |
