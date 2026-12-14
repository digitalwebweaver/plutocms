# 01 — Authentication and User Management

## Purpose

Secure login for Super Admin, LT and members, a strong account lifecycle, and role-appropriate landing after login. This is the foundation and a review gate (owner sign-off).

## User stories

- As a member, I receive an invite link, set my password and land on my member dashboard.
- As a member, I can log in with email or mobile + password (code / magic-link login removed by owner decision D81, 2026-12-09).
- As an LT member or Super Admin, I must set up two-factor authentication before I can use admin features (unless the Super Admin has made it optional).
- As any user, I can reset a forgotten password, see my active sessions and log out of all devices.
- As the LT, I can deactivate or suspend a member, and they can no longer log in.

## Functional requirements

| ID | Requirement |
|---|---|
| FR-AUTH-001 | Users log in with email (or mobile number) + password. Passwords are hashed with Argon2id (or bcrypt cost ≥ 12). |
| FR-AUTH-002 | Login with a 6-digit code emailed to the account (10 minutes, single use, 5 tries), as an alternative to the password. **Restored by owner decision 2026-12-14 (D100)**, replacing D81. Not for accounts with 2FA (they use password + second factor). A code also activates an invited account. Magic links stay out. |
| FR-AUTH-003 | Accounts are created only by invitation (LT or Super Admin) unless "member self-registration" is turned on in settings (FR-SET-007, default off). |
| FR-AUTH-004 | Invite link: single use, expires after 7 days, can be resent by LT; accepting sets the password and activates the account. |
| FR-AUTH-005 | Password rules: minimum 10 characters, checked against a common-password list; rules configurable by Super Admin (FR-SET-010). |
| FR-AUTH-006 | Password reset by email link (single use, 30-minute expiry); all other sessions are revoked after a reset. |
| FR-AUTH-007 | Two-factor authentication (TOTP authenticator app, with email OTP as backup and 10 recovery codes). Required for Super Admin and all LT roles by default; the Super Admin can switch the requirement off (owner decision 2026-12-08), making 2FA optional for everyone. Members can always turn it on. Accounts with 2FA log in with password + second factor. |
| FR-AUTH-008 | After successful login, each user is redirected to their role dashboard: Super Admin → `/admin`, LT → `/lt`, Member → `/app`. Requested deep links are honoured only if the role may access them. |
| FR-AUTH-009 | Sessions use secure, HttpOnly, SameSite=Lax cookies. Idle timeout: 30 minutes for Super Admin/LT, 30 days (rolling) for members; values configurable (FR-SET-010). |
| FR-AUTH-010 | Users can view active sessions (device, browser, approximate location, last active) and revoke one or all. |
| FR-AUTH-011 | Login from a new device sends a security email (FR-NOTIF-008). |
| FR-AUTH-012 | Rate limiting: max 5 failed logins per account per 15 minutes, then a 15-minute lockout; per-IP limits on login, OTP and reset endpoints. |
| FR-AUTH-013 | Bot and abuse protection without a third-party CAPTCHA (owner decision 2026-12-08: no Cloudflare/Turnstile): per-account lockout (FR-AUTH-012), per-IP rate limits on login, OTP, magic-link, reset and public forms, and hidden honeypot fields on public forms. |
| FR-AUTH-014 | Account statuses: `invited`, `active`, `suspended`, `deactivated`. Only `active` users can log in. Suspending or deactivating revokes all sessions immediately. |
| FR-AUTH-015 | Every login, failed login, logout, password change, 2FA change, status change and role change is written to the audit log (FR-LT-010). |
| FR-AUTH-016 | Users can change their password, set up or disable optional 2FA (members only), and update login email (re-verified). |

## Business rules

- A user has exactly one account role (Super Admin, LT role via an active LT term, or Member). LT members are also Members and keep their own profile.
- LT access derives from an active LT term (FR-ROLE in file 14). When a term ends, LT permissions end automatically; the user stays a Member.
- A suspended or deactivated user's public page is hidden (FR-MEM-006) and they receive no emails (FR-NOTIF-006).
- The last remaining Super Admin cannot be deactivated or demoted.

## Key screens and flows

- `/login` (password tab, OTP/magic-link tab), `/login/2fa`, `/invite/[token]`, `/forgot-password`, `/reset-password/[token]`
- `/app/profile/security`: password, 2FA, sessions
- Flow: invite → set password → (LT: enrol 2FA) → role dashboard

## Data touched

`users`, `sessions`, `accounts`, `verification_tokens`, `two_factor`, `invites`, `lt_terms`, `audit_logs`

## Edge cases

- Invite accepted after expiry → "link expired, ask your LT to resend".
- User's LT term ends while logged in → next request loses LT permissions and redirects to `/app`.
- Same email invited twice → second invite replaces the first.
- Locked account + correct password → still locked until timeout; message does not reveal whether the account exists.
- Mobile number login when two accounts share a number → not allowed; mobile must be unique if used for login.

## Open questions / to clarify

- Should login by mobile number use an SMS OTP? (Not discussed. Assumed: mobile + password only; OTP goes by email.)
