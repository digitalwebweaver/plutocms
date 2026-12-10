# 04 — Auth, User Management and Tenancy Strategy

User management is the priority foundation (Phase 1) and ends at an **owner sign-off checkpoint**.

## Authentication (Better Auth)

- Plugins: email + password, two-factor (TOTP + backup codes + emailed code). Email OTP and magic-link login were removed by owner decision D81 (2026-12-09), admin/session management. Mobile + password via a custom identifier lookup.
- Password hashing: Argon2id (`@node-rs/argon2`) configured as Better Auth's hasher.
- Sessions: DB-backed, cookie `__Secure-cms.session`, HttpOnly, Secure, SameSite=Lax. Idle timeout from settings (LT/Admin 30 min, member 30 days rolling).
- 2FA enforcement: a middleware check after login: if the user has an LT term or `is_super_admin` and no 2FA, redirect to `/login/2fa/setup` and block all other routes.
- Rate limiting: Redis sliding window (`src/lib/rate-limit.ts`): login 5 per account per 15 min, OTP 3 per email per 15 min, per-IP caps. No third-party CAPTCHA (FR-AUTH-013): lockout + rate limits + honeypots.

## RBAC

- `src/server/rbac/permissions.ts` maps roles → permission keys (from `requirements/14-user-roles-permissions.md`).
- `getActor(session)` resolves: `is_super_admin`, active LT term role (by date in Asia/Kolkata), member id.
- `requirePermission(actor, key, resource?)` throws `ForbiddenError` (→ 403) and enforces ownership for `*.own` keys.
- Used in every Server Action, Route Handler and protected page loader; covered by a permission-matrix test that checks every key × role combination.

## Role-based redirects

| Actor | After login |
|---|---|
| Super Admin | `/admin` |
| LT (active term) | `/lt` |
| Member | `/app` |

`/app` is reachable by everyone with a member record (LT are members too).

## Account lifecycle

`invited` → (accept invite) → `active` ⇄ `suspended` → `deactivated` (→ reactivate → `active`). Suspend/deactivate revokes all sessions, hides the public page (410) and stops emails. All transitions are audited.

## Tenancy strategy

Single chapter at launch. Every chapter-scoped table has `chapter_id`; the current chapter is resolved from the request host (`chapters.domain`) by `getChapter()`. All service queries filter by `chapter_id`. Multi-chapter rollout later needs only: chapter onboarding UI, per-chapter domains in Cloudflare, and a cross-chapter Super Admin view (out of scope now).
