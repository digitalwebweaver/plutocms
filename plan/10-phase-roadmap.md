# 10 — Phase Roadmap

## Working rule

All development (Phases 0–7) is **local only**: no commits, no servers. Deployment, CI and everything that needs the internet is Phase 8, planned in detail after Phase 7 sign-off.

Work **top to bottom, one sub-phase at a time**. A sub-phase is done only when its acceptance criteria pass **and** its smoke test (`pnpm test:smoke`) passes and is recorded in `dev/SESSION-LOG.md`. Don't start the next phase until every sub-phase of the current phase is functionally complete. After each sub-phase, update `dev/PROGRESS.md`, `dev/CURRENT-STATUS.md` and `dev/SESSION-LOG.md`.

## Cross-cutting rules

Architecture-first · schema/code column sync · security · design consistency (design.md) · premium design standard · responsive everywhere (light theme, mobile-first) · scope awareness · smoke test after every feature. Full text in `CLAUDE.md`.

## Phases

| Phase | Name | Sub-phases | Implements | Spec |
|---|---|---|---|---|
| 0 | Foundation (local) | 0A Repo scaffold · 0B Design system · 0C Database and schema · 0D Runtime services (Redis, worker, storage, mail, env, health) | NFR-SEC-007, NFR-SEC-009, NFR-I18N-001, design.md | [phase-0-foundation.md](phases/phase-0-foundation.md) |
| 1 | Auth and user management | 1A Password login, sessions, role redirect · 1B Invites, reset, OTP and magic link · 1C RBAC and LT terms · 1D 2FA, rate limits, lockout, honeypots · 1E Sessions, account lifecycle, audit base, security emails · **CHECKPOINT: owner sign-off** | FR-AUTH-001–016, ROLE-001–008, FR-LT-009, FR-NOTIF-008 | [phase-1-auth-user-management.md](phases/phase-1-auth-user-management.md) |
| 2 | Members, membership and teams | 2A Member records and LT member list · 2B Bulk import · 2C Membership tracking · 2D Chapter teams and badges data | FR-MEM-001–011, FR-MSHIP-001–007, FR-MSHIP-010, FR-TEAM-001–003, FR-TEAM-007–008 | [phase-2-members-membership-teams.md](phases/phase-2-members-membership-teams.md) |
| 3 | Microsite and editor | 3A PWA app shell · 3B Media pipeline · 3C Core section editors · 3D Optional section editors · 3E Draft, publish, preview, versions, completeness · 3F Slugs and approval queue · 3G Public member page | FR-APP-001–011, FR-APP-013, FR-APP-015, FR-APP-017, FR-SITE-001–019, FR-SLUG-001–008, FR-LT-001–003, FR-TEAM-004–005, FR-TEAM-010 | [phase-3-microsite-editor.md](phases/phase-3-microsite-editor.md) |
| 4 | Enquiries and notifications | 4A Enquiry form and inbox · 4B Email infrastructure and enquiry emails · 4C Expiry reminders and grace period · 4D Push, notification emails, announcements | FR-NOTIF-001–013, FR-MSHIP-008–009, FR-APP-014, FR-APP-016, FR-LT-005 | [phase-4-enquiries-notifications.md](phases/phase-4-enquiries-notifications.md) |
| 5 | Chapter site and LT panel | 5A Chapter home page · 5B Directory and category pages · 5C Visitor and join enquiries · 5D Insights and chapter analytics · 5E LT dashboard and audit log viewer | FR-CHAP-001–007, FR-TEAM-006, FR-LT-004, FR-LT-006–008, FR-LT-010, FR-APP-012 | [phase-5-chapter-site-lt-panel.md](phases/phase-5-chapter-site-lt-panel.md) |
| 6 | Settings, SEO/AEO, performance | 6A Super Admin settings · 6B Metadata and structured data · 6C Crawl files, revalidation, IndexNow · 6D Performance hardening | FR-SET-001–015, FR-SEO-001–017, NFR-PERF-001–007 | [phase-6-settings-seo-performance.md](phases/phase-6-settings-seo-performance.md) |
| 7 | Local hardening and acceptance | 7A Security review, backups, restore test (local) · 7B End-to-end acceptance (local) · **CHECKPOINT: owner sign-off, development complete** | NFR-SEC-*, NFR-AVAIL-002, NFR-COMP-001–003, NFR-A11Y-*, NFR-DEV-002 | [phase-7-launch.md](phases/phase-7-launch.md) |
| 8 | Deployment and migration (outline) | 8A Repository and CI (first commit) · 8B Staging and monitoring · 8C Production infrastructure and data migration · 8D Pilot with 5 members · 8E Production rollout | NFR-AVAIL-001/003, NFR-SEC-001/007/008/010, NFR-PERF-001, NFR-DEV-001/003 | [phase-8-deployment-migration.md](phases/phase-8-deployment-migration.md) |

## Sequencing dependencies

- Phase 0 → everything. Phase 1 → everything that needs a user (all later phases). **Phase 2 starts only after owner sign-off on Phase 1.**
- 2A (members) → 2B, 2C, 2D, all of Phase 3.
- 3B (media) → 3C/3D (image fields). 3E (publish) → 3G (public page). 3F (approvals) gates first publish when approval is on.
- 3G → 4A (enquiry form lives on the public page) → 4B (enquiry emails).
- 2C (membership dates) → 4C (reminders).
- 3G + 2D → 5A (teams block) and 5B (directory).
- 6A settings that affect earlier features (badges toggle, reminder days, approvals) are read through `settings` service from the start with seeded defaults; 6A adds the UI.
- 6B/6C refine SEO on pages from 3G and 5B; 6D measures everything that can be measured locally.
- Phase 7 sign-off → Phase 8 (deployment). Checks that need a live URL (Rich Results on a live page, WebPageTest from Mumbai, Cloudflare cache hits, PWA install on phones, Search Console) are done in 8C.

## Open decisions / revisit later

| Item | Status |
|---|---|
| Q1: all four LT roles get full member-edit access, or only three | Assumed all four; confirm before 1C |
| Q2: exact approval scope | Assumed slugs, first publish, testimonials; confirm before 3F |
| Q3: final domain | Needed before Phase 8 |
| Q4: single chapter vs multi-chapter product | Single now, tenant-ready model |
| Q5: free vs paid add-ons | Not decided; nothing paid is built |
| Q6: page behaviour when a member leaves | Assumed hide (410); confirm before 2A |
| Q7: hosting: VPS + Coolify vs Vercel Pro | Assumed VPS; confirm before Phase 8 |
| Q8: grace period default | Assumed 15 days |
| Better Auth vs Auth.js, Drizzle vs Prisma, SES vs Resend | Assumed Better Auth, Drizzle, SES |
| Owner's chapter HTML template | In repo at `html/` (public site only). Tokens reconciled into `design.md` |
| Logged-in app design | No template; own design in `plan/11-app-experience.md`; shell built in 0B/1A, PWA layer in 3A |
| Multilingual sections (Gujarati/Hindi) | Revisit later |
| Custom member domains | Revisit later |
| WhatsApp Business API alerts | Revisit later |
| Membership fee records for Treasurer | Revisit later |
| Built-in appointment booking | Revisit later (external link only now) |
