# Phase 5 — Chapter Site and LT Panel

## 5A — Chapter home page

**Goal:** Rebuild the owner's chapter HTML template as the editable home page.

**Deliverables:** components converted from `html/` (hero, about, meeting details, LT team, chapter teams block, gallery, events list, testimonials, Visit CTA); `chapter_content_blocks` editing UI at `/lt/chapter` (permission `chapter_home.edit`); Chapter footer data shared with member pages.

**Implements:** FR-CHAP-001, FR-CHAP-002, FR-TEAM-006.

**Key technical decisions:** template markup converted to server components using design tokens; any heavy template scripts replaced to meet NFR-PERF budgets.

**Acceptance criteria:**
- `/` visually matches the template at 390px and 1280px (owner review of screenshots).
- Editing the hero text in `/lt/chapter` and saving → `/` shows the new text after revalidation (E2E).
- Chapter teams block lists current teams with links to member pages; hidden members excluded.
- VP without `chapter_home.edit` (setting = President only) → 403 on save.
- Lighthouse mobile on `/`: Performance ≥ 90.
- **Smoke:** `pnpm test:smoke` passes.

## 5B — Directory and category pages

**Goal:** Public directory and category/city landing pages for search.

**Deliverables:** `/members` (cards, search, category filter); `/members/[category]` and `[category]-[city]` pages; `/directory` → 301 to `/members`; "Other members in this chapter" block and breadcrumbs on member pages; revalidation on publish/status change.

**Implements:** FR-CHAP-003, FR-CHAP-004, FR-CHAP-005, FR-CHAP-007, FR-SEO-007, NFR-SEC-012.

**Key technical decisions:** pages statically generated from published members only.

**Acceptance criteria:**
- Directory lists only published, active members (suspended seed member absent).
- `/members/interior-designers-vadodara` lists matching members; empty category → 404.
- Member page shows 3–6 "other members" links and a breadcrumb to its category.
- 100 directory search requests in a minute from one IP → 429 after the configured limit; Googlebot user-agent from a verified IP is not limited.
- **Smoke:** `pnpm test:smoke` passes.

## 5C — Visitor and join enquiries

**Goal:** Visit and join forms on the chapter site feed an LT inbox.

**Deliverables:** `/visit`, `/join` forms (honeypot + rate limit); `/lt/visitors` (list, detail, assign to LT member, status new/contacted/visited/joined/closed, notes); LT email notifications to configured recipients.

**Implements:** FR-CHAP-006, FR-LT-004, FR-NOTIF-005.

**Key technical decisions:** Visitor and join enquiries reuse the `enquiries` table with `kind` and `member_id = NULL`, so one inbox model, one rate limiter and one notification path serve both.

**Acceptance criteria:**
- Visit form submission → row `kind='visit'`; email to LT recipients in Mailpit.
- Assigning to Secretary → visible as assigned; status change audited.
- Member role → 403 on `/lt/visitors`.
- **Smoke:** `pnpm test:smoke` passes.

## 5D — Insights and chapter analytics

**Goal:** First-party analytics for members and the LT.

**Deliverables:** event endpoint (view, call, whatsapp, email, directions, vcard, share, enquiry) with bot filtering and visitor hash; `analytics.rollup` job; `/app/insights` (7/30/90 days, referrer categories); `/lt/analytics` (totals, top 10 pages, completeness leaderboard, incomplete/unpublished pages).

**Implements:** FR-APP-012, FR-LT-006.

**Key technical decisions:** no third-party trackers or cookies for visitors; events sent with `navigator.sendBeacon`.

**Acceptance criteria:**
- Visiting a page and tapping WhatsApp → `view` and `whatsapp` events recorded; known bot user-agents ignored.
- Insights totals match seeded event counts (integration test).
- Member sees only own insights; LT sees chapter-wide.
- **Smoke:** `pnpm test:smoke` passes.

## 5E — LT dashboard and audit log viewer

**Goal:** One LT home screen and a searchable audit trail.

**Deliverables:** `/lt` dashboard (pending approvals, expiring in 30 days, new visitor enquiries, failed emails, recent activity); `/lt/audit` (filters actor/member/action/date, before/after diff, CSV export for President and Super Admin); member "my activity" view.

**Implements:** FR-LT-007, FR-LT-010, FR-NOTIF-009 (failures surfaced).

**Key technical decisions:** Dashboard counts come from indexed queries (no caching) so the LT always sees live numbers; audit diffs are computed at read time from stored before/after JSON.

**Acceptance criteria:**
- Dashboard counts match DB state for seeded data.
- Audit filter by member returns only that member's entries; diff shows changed fields.
- CSV export as VP → 403; as President → file download with expected columns.
- **Smoke:** `pnpm test:smoke` passes.

## Phase 5 Exit Checklist

- [ ] 5A–5E acceptance criteria met
- [ ] Smoke tests passed and recorded for every sub-phase
- [ ] Owner reviewed home page against the original template
- [ ] dev/ files updated
