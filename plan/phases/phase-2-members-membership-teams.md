# Phase 2 — Members, Membership and Teams

Starts only after the Phase 1 owner sign-off.

## 2A — Member records and LT member list

**Goal:** LT can create, view, search and manage members; creating a member creates the account, member record and an empty draft profile.

**Deliverables:** `members` service; `/lt/members` (list with search, filters, sort), `/lt/members/new`, `/lt/members/[id]` (tabs: Profile, Membership, Teams, Activity); status actions (on hold, suspend, deactivate, reactivate; no alumni); "Send invite" and "Reset password" actions; "Preview as member" (read-only); categories management.

**Implements:** FR-MEM-001, FR-MEM-002, FR-MEM-004, FR-MEM-005, FR-MEM-007, FR-MEM-008, FR-MEM-009, FR-MEM-010, FR-MEM-011, FR-LT-008.

**Key technical decisions:** member creation runs in one DB transaction (user + member + draft profile); status changes go through one service function that also revokes sessions and logs audit.

**Acceptance criteria:**
- Secretary creates a member → rows exist in `users` (invited), `members`, `profiles` (draft); invite email in Mailpit.
- Duplicate email → field error "already a member".
- Member list at 360px uses `StackTable`; search "shah" returns matching members only.
- Suspend → user's sessions revoked and `audit_logs` row `member.status.suspended`.
- Member role calling the create action → 403.
- "Preview as member" renders the member dashboard with all buttons disabled.
- **Smoke:** `pnpm test:smoke` passes including create-member happy path.

## 2B — Bulk import

**Goal:** Import the chapter roster from CSV or XLSX with validation preview.

**Deliverables:** `/lt/members/import` (upload, preview table with row errors, confirm); template download; import job on `system` queue with progress; option to send invites after import.

**Implements:** FR-MEM-003.

**Key technical decisions:** parse with `papaparse`/`exceljs`; validate each row with the same Zod schema as 2A; nothing saved until confirm.

**Acceptance criteria:**
- Template with 30 valid rows → 30 members created; 2 rows with bad email/duplicate → reported, 28 created, 2 skipped.
- 600-row file processes in the background with a progress bar; page can be left and revisited.
- Dates in `DD/MM/YYYY` and `YYYY-MM-DD` both parse; invalid date flagged.
- **Smoke:** `pnpm test:smoke` passes including a 5-row import.

## 2C — Membership tracking

**Goal:** Registration/expiry dates, status, renewals; LT list; member's own read-only card.

**Deliverables:** `membership` service (status calculation per FR-MSHIP-003 using settings defaults); Membership tab on member detail (dates, status pill, renewal history, Renew dialog); `/lt/membership` list (filters 30/60/90 days, expired, sorted by expiry); member `/app` Home membership card; daily job `membership.daily` (status recompute only; reminders come in 4C).

**Implements:** FR-MSHIP-001, FR-MSHIP-002, FR-MSHIP-003, FR-MSHIP-004, FR-MSHIP-005, FR-MSHIP-006, FR-MSHIP-007, FR-MSHIP-010.

**Key technical decisions:** dates stored as `DATE`, computed in Asia/Kolkata; public-profile service never selects these columns (enforced by test).

**Acceptance criteria:**
- Member with `expires_on` = today + 20 → status `expiring_soon`; today − 1 → `expired` (unit tests with fixed clock).
- Renew to a later date → `membership_renewals` row with previous date and renewed_by; earlier date → validation error (unless Super Admin).
- Member sees own dates on `/app`; request for another member's dates via action → 403.
- `/lt/membership?filter=30` lists only members expiring within 30 days, sorted ascending.
- **Smoke:** `pnpm test:smoke` passes including renew happy path.

## 2D — Chapter teams and assignments

**Goal:** LT manages teams, leads and members per term; data ready for badges.

**Deliverables:** `teams` service; `/lt/teams` (teams list, reorder, archive; assignments per term with lead/member and display title; roll over to next term); Teams tab on member detail; daily job `teams.termEnd`.

**Implements:** FR-TEAM-001, FR-TEAM-002, FR-TEAM-003, FR-TEAM-007, FR-TEAM-008, FR-TEAM-011.

**Key technical decisions:** LT roles shown through the same badge model by mapping `lt_terms` into the badge query (no duplicate data).

**Acceptance criteria:**
- Seeded default teams appear; LT creates "Visitor Host" assignments: 1 lead + 4 members for Jan–Jun 2027.
- One member can be in two teams at once.
- Roll over creates identical assignments for the next term with new dates; originals unchanged.
- Job with clock after `ends_on` marks assignments as past (query `current` excludes them).
- Team assignment grants no permission: Visitor Host member calling `/lt/visitors` → 403.
- **Smoke:** `pnpm test:smoke` passes.

## Phase 2 Exit Checklist

- [x] 2A–2D acceptance criteria met
- [x] Smoke tests passed and recorded for every sub-phase
- [x] Membership dates proven absent from public queries (test) — done in 3G (`tests/smoke/public-page.spec.ts`, `tests/integration/publishing.test.ts`)
- [x] dev/ files updated
