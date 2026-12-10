# Phase 1 — Auth and User Management (priority foundation, review gate)

Deep and strong authentication, RBAC and account lifecycle. **The phase ends at an owner sign-off checkpoint; Phase 2 does not start until the owner has manually tested and approved.**

## 1A — Password login, sessions and role redirect

**Goal:** Users log in with email/mobile + password and land on their role dashboard.

**Deliverables:** Better Auth config (`src/server/auth/index.ts`) with Argon2id; `/login` page (password tab); `getSession()`/`requireSession()`; role dashboards `/admin`, `/lt`, `/app` rendered inside the real `AppShell` with per-role tabs; login screen in the app design (`plan/11-app-experience.md` §4 Auth); redirect logic `src/server/auth/redirect.ts`; logout.

**Implements:** FR-AUTH-001, FR-AUTH-008, FR-AUTH-009 (cookie flags), ROLE-007.

**Key technical decisions:** DB sessions (revocable) rather than JWT; mobile login via lookup to email identifier.

**Acceptance criteria:**
- Integration test: seeded Super Admin, President and Member log in → redirected to `/admin`, `/lt`, `/app` respectively.
- `GET /lt` as Member → 403 page; as guest → 302 to `/login?next=/lt`.
- Wrong password → generic "Email or password is incorrect" (no account enumeration).
- Session cookie has `HttpOnly`, `Secure` (prod), `SameSite=Lax`.
- **Smoke:** `pnpm test:smoke` includes login of each seeded role (Playwright, mobile + desktop) and passes.

## 1B — Invites, password reset, OTP and magic link

**Goal:** Invite-only onboarding and passwordless options.

**Deliverables:** `invites` service; `/invite/[token]` (set password); `/forgot-password`, `/reset-password/[token]`; OTP and magic-link tab on `/login`; React Email templates: invite, reset, OTP, magic link.

**Implements:** FR-AUTH-002, FR-AUTH-003, FR-AUTH-004, FR-AUTH-005, FR-AUTH-006, FR-NOTIF-008 (these emails).

**Key technical decisions:** tokens stored hashed (SHA-256); single use; expiry per FR-AUTH-002/004/006.

**Acceptance criteria:**
- Invite flow E2E: create invited user (script) → email in Mailpit → open link → set password → status becomes `active` → lands on `/app`.
- Reusing an accepted invite link → "link already used"; expired (8 days, fake timers) → "link expired".
- Password shorter than 10 chars or on the common list → field error.
- Reset revokes other sessions (integration test: session B invalid after reset in session A).
- OTP: valid code logs in; reused or 11-minute-old code rejected.
- **Smoke:** `pnpm test:smoke` passes including the invite and OTP happy paths.

## 1C — RBAC and LT terms

**Goal:** Central permission layer and term-based LT roles.

**Deliverables:** `src/server/rbac/permissions.ts` (keys from requirements/14), `getActor()`, `requirePermission()`; `lt_terms` service; `/lt/terms` page (President + Super Admin) to create/end terms; LT badge source for later use.

**Implements:** ROLE-001–006, ROLE-008 (helper), FR-LT-009, FR-AUTH-008 (LT detection by term).

**Key technical decisions:** permissions resolved per request from DB (no stale role in cookie); term dates evaluated in Asia/Kolkata.

**Acceptance criteria:**
- Matrix test: for every permission key × role (Super Admin, 4 LT roles, Member, guest) the allow/deny result matches requirements/14 (all cases pass).
- Ending a President's term (set `ends_on` to yesterday) → next request to `/lt` returns 403 and `/app` still works.
- `POST` create-term action as Secretary → 403; as President → 201.
- **Smoke:** `pnpm test:smoke` passes; `/lt/terms` loads for President.

## 1D — 2FA, rate limits and lockout

**Goal:** Harden login.

**Deliverables:** TOTP 2FA (enrol with QR, verify, 10 recovery codes, email OTP backup); forced enrolment for LT/Super Admin (`/login/2fa/setup`) while the Super Admin switch "Require 2FA for LT and Super Admin" is on (on `/admin`; default on); Redis rate limiter on login, OTP, magic-link and reset; lockout. No third-party CAPTCHA (owner decision: no Cloudflare/Turnstile).

**Implements:** FR-AUTH-007, FR-AUTH-012, FR-AUTH-013.

**Key technical decisions:** enforcement in middleware + server check (not UI only).

**Acceptance criteria:**
- LT user without 2FA → every route except `/login/2fa/setup` and `/logout` redirects to setup; with the Super Admin switch off, they get normal access.
- Valid TOTP passes; invalid rejected; a recovery code works once only.
- 6th failed login within 15 minutes → locked message; correct password still rejected until 15 minutes pass (fake timers).
- 4th OTP or reset request for one email within 15 minutes → 429 "Too many attempts, try again in N minutes"; per-IP login limit returns 429 (integration test with a fixed clock).
- **Smoke:** `pnpm test:smoke` passes; LT login with TOTP happy path passes.

## 1E — Sessions, account lifecycle, audit base, security emails

**Goal:** Complete account management and the audit trail foundation.

**Deliverables:** `/app/profile/security` (change password, optional member 2FA, active sessions list with revoke one/all, change email with re-verification); account status transitions service (suspend, deactivate, reactivate) with session revocation; `audit` service + `audit_logs` writes for auth events; new-device login email; last-Super-Admin protection.

**Implements:** FR-AUTH-010, FR-AUTH-011, FR-AUTH-014, FR-AUTH-015, FR-AUTH-016, FR-NOTIF-008.

**Key technical decisions:** device fingerprint = user-agent family + IP /24 hash to detect "new device" without storing raw IPs long-term.

**Acceptance criteria:**
- Revoke-all ends other sessions immediately (second browser context gets 302 to `/login`).
- Suspending a user with an active session → their next request is rejected (302 to `/login` with "account not active").
- Login from a new browser context sends a "new device" email (Mailpit).
- `audit_logs` contains rows for login, failed login, logout, password change, 2FA enable, status change (integration test checks each action key).
- Attempt to deactivate the only Super Admin → error.
- **Smoke:** `pnpm test:smoke` passes.

## ✅ CHECKPOINT — Owner manual testing and sign-off

Stop here. The owner tests **locally**: on the PC at `http://localhost:<port>` and on a phone over the same Wi-Fi (`next start -H 0.0.0.0`, then `http://<PC IP>:<port>`). Provide test accounts (Super Admin, one per LT role, two members). Emails are read in Mailpit (http://localhost:8025). Owner verifies:
- [ ] Each role logs in and lands on the correct dashboard
- [ ] Invite, reset password, OTP and magic link work (emails in Mailpit; real inbox delivery is verified in Phase 8)
- [ ] LT 2FA enrolment and login work on a phone authenticator app
- [ ] Lockout and rate limits behave as expected
- [ ] Suspend/reactivate behaves as expected
- [ ] Owner sign-off recorded in `dev/SESSION-LOG.md` and `dev/PROGRESS.md` (date + name)

## Phase 1 Exit Checklist

- [ ] 1A–1E acceptance criteria met
- [ ] Smoke tests passed and recorded for every sub-phase
- [ ] Permission matrix test green for all keys and roles
- [ ] Owner sign-off received
- [ ] dev/ files updated
