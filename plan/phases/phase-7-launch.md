# Phase 7 — Local Hardening and Acceptance

The last development phase. Everything runs on the local machine (CLAUDE.md "Local environment"). When this phase is signed off, development is complete and Phase 8 (deployment and migration) is planned in detail.

## 7A — Security review, backups and restore test (local)

**Goal:** Verify security, privacy and recovery before any real member data exists.

**Deliverables:** completed security checklist (plan/05); `pnpm audit --prod` clean of high/critical; DPDP consent screen at onboarding and privacy notice; data export and deletion flows; backup job (`backup.db`: dump → gzip → encrypt → S3 backups bucket, 30-day retention) running against local services; `docs/runbooks/restore.md`.

**Implements:** NFR-SEC-001–012 (local parts), NFR-AVAIL-002, NFR-COMP-001, NFR-COMP-002, FR-SET-011.

**Key technical decisions:** Restore is tested on a fresh database rather than assumed; a backup that has never been restored doesn't count. The same runbook is repeated on production infrastructure in 8C.

**Acceptance criteria:**
- All items in the plan/05 security checklist pass (automated where listed).
- Restore of the latest local backup into a fresh database succeeds; the app boots against it and a member page renders.
- Member data export downloads JSON with their profile, enquiries and media links; deletion anonymises the user (integration test).
- axe: 0 serious/critical issues on public pages and main app screens (NFR-A11Y-001).
- **Smoke:** `pnpm test:smoke` passes.

## 7B — End-to-end acceptance (local)

**Goal:** The owner accepts the complete system before deployment work starts.

**Deliverables:** full e2e suite green at 360, 390, 768, 1024, 1280 and 1440 px (NFR-DEV-002); Lighthouse budgets green locally on `/`, `/members` and a seeded member page; owner walkthrough of every role on the PC and on a phone over the local network; fixes for issues found; final `dev/` update marking development complete.

**Implements:** end-to-end validation of FR-AUTH, FR-APP, FR-SITE, FR-NOTIF, FR-LT, FR-SET; NFR-DEV-002.

**Key technical decisions:** Issues found are fixed now or moved to "revisit later" with owner agreement, so Phase 8 only deals with deployment.

**Acceptance criteria:**
- Owner completes the walkthrough checklist (each role logs in, edits, publishes, approves, handles enquiries; emails checked in Mailpit).
- No open defects of severity high.
- **Smoke:** `pnpm test:smoke` passes.

## Phase 7 Exit Checklist

- [ ] 7A–7B acceptance criteria met
- [ ] Restore test documented
- [ ] Owner sign-off: development complete
- [ ] dev/ files updated; Phase 8 planning starts
