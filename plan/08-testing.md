# 08 — Testing Strategy

| Level | Tool | Scope | Command |
|---|---|---|---|
| Type check + lint | `tsc`, ESLint | Whole repo | `pnpm typecheck && pnpm lint` |
| Unit | Vitest | Services, validators, permission map, slug rules, date logic | `pnpm test:unit` |
| Integration | Vitest + MySQL test DB (Docker) | Server actions and route handlers with real DB, RBAC per role | `pnpm test:int` |
| E2E | Playwright | Critical user flows across mobile and desktop viewports | `pnpm test:e2e` |
| Smoke | Playwright (tagged `@smoke`) | Build boots, key routes load, current feature happy path | `pnpm test:smoke` |
| Performance | Lighthouse CI | Budgets from NFR-PERF-003 | `pnpm lhci` |
| Accessibility | `@axe-core/playwright` | Public pages and main app screens | part of `test:e2e` |
| Schema sync | drizzle-kit | Schema ↔ migrations | `pnpm db:check` |

## Smoke test (required after every sub-phase)

`pnpm test:smoke` runs `scripts/smoke.sh`:
1. `pnpm build` succeeds.
2. `pnpm start` boots on port 3000; `GET /api/health` returns 200 with `{ db: "ok", redis: "ok" }`.
3. Visits key routes for the current phase (list maintained in `tests/smoke/routes.ts`) and asserts status 200 (or expected 302/403) and no console errors.
4. Runs the `@smoke` Playwright specs for features built so far.

Record the command output summary (pass/fail counts) in `dev/SESSION-LOG.md`.

## Test data

`pnpm db:seed:test` creates: Super Admin, one user per LT role, 3 members (one published, one draft, one suspended), categories, teams, settings. Credentials in `tests/fixtures/users.ts` (test-only).

## Coverage expectations

- Services: ≥ 80% line coverage.
- Every permission key has an allow and a deny test per role (matrix test).
- Every acceptance criterion in `plan/phases/*` maps to at least one automated test or a documented manual check.
