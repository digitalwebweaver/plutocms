# 07 — Design System and Responsive Rules

Source of truth: `design.md` (shared tokens; public site follows the owner's template in `html/`) and `plan/11-app-experience.md` (logged-in app, which has no template).

## Setup (sub-phase 0B)

1. Tokens are already extracted from `html/css/style.css` into `design.md` §1; verify against the template and correct any drift.
2. Define tokens as CSS variables in `src/app/globals.css`; map to Tailwind theme in `tailwind.config.ts` (`colors.brand`, `colors.ink`, `colors.muted`, `colors.line`, `colors.surface`, `colors.bg`, radius, shadows).
3. Install shadcn/ui; restyle primitives to the tokens; build the inventory in `design.md` §3.
4. Build `/dev/design` (dev-only route, 404 in production) showing every component and state, used for visual review.

## Responsive rules

- Mobile-first CSS; breakpoints: `sm` 640, `md` 768, `lg` 1024, `xl` 1280.
- Verified at 360, 390, 768, 1024, 1280, 1440 widths (NFR-DEV-002) via Playwright screenshot tests on key pages.
- Member page: e-card layout < 768px; desktop one-page site ≥ 768px (FR-SITE-003).
- App: bottom tab bar < 1024px; sidebar ≥ 1024px.
- Tables use `StackTable` below 600px; no horizontal page scroll at 360px.
- Light theme only (dark mode out of scope).

## Premium standard checklist (every screen)

- [ ] Uses only design tokens and shared components
- [ ] Clear hierarchy: one H1, one primary action
- [ ] Loading skeleton, empty state, error state and success feedback designed
- [ ] 44px touch targets, visible focus, labels on every input
- [ ] Checked at 360px and 1280px
