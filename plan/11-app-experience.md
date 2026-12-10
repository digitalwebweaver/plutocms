# 11 — App Experience (logged-in PWA)

The logged-in side (members, LT, Super Admin) has **no HTML template**; the owner's HTML in `html/` covers the public website only. This document defines the app's own design: on a phone it must feel like an installed native app, not a website. Tokens come from `design.md` §1 (shared brand); visual rules from `design.md` §4.

Implements FR-APP-001–017, FR-AUTH screens, FR-LT screens, FR-SET-015 shell; NFR-PERF-007, NFR-A11Y-*, NFR-DEV-003.

## 1. Principles

1. **App, not page.** Fixed chrome (app bar + tab bar), only the content scrolls. No site header/footer, no marketing content, no horizontal scroll.
2. **Thumb-first.** Primary actions in the bottom third: tab bar, sticky save bar, FAB, bottom sheets. Nothing important only in the top corners.
3. **Instant feel.** Skeletons on navigation, optimistic updates for toggles/reorder/status, auto-save with a visible "Saved" state. Target: interactive < 2.5 s on a mid-range Android over 4G (NFR-PERF-007); tab switches feel immediate (prefetched routes).
4. **One task per screen.** Editors open full-screen (mobile) with one clear Save/Done; secondary actions go in an action sheet.
5. **Calm and premium.** Tinted background, white cards, generous spacing, one accent moment per screen (gold dot, membership card). No clutter, no tracked-out capitals.

## 2. Native-feel checklist (applies to every app screen)

| Detail | How |
|---|---|
| Standalone launch | Manifest `display: standalone`, `start_url: /app`, `scope: /`, `theme_color #0B4A6B`, `background_color #F3F8FB`; maskable icons 192/512; iOS `apple-touch-icon` + `apple-mobile-web-app-capable` + splash images |
| Safe areas | `viewport-fit=cover`; app bar padded by `env(safe-area-inset-top)`, tab bar by `env(safe-area-inset-bottom)` |
| Full-height layout | `100dvh` shell; `overscroll-behavior: none` on the shell, `contain` inside sheets (no page bounce / pull-to-refresh fighting the UI) |
| Touch feel | `-webkit-tap-highlight-color: transparent` + own `:active` scale(.97) press state; `touch-action: manipulation` (no double-tap zoom delay); `user-select: none` on chrome only |
| Screen transitions | CSS View Transitions (`@view-transition { navigation: auto }` + Next.js `viewTransition` where supported): push = slide from right, tab switch = cross-fade. No JS animation library. Reduced motion → instant |
| Large titles | Title starts large (28px) under the app bar and collapses into the bar on scroll (CSS scroll-driven animation, fallback: static) |
| Bottom sheets | `<dialog>`-based `BottomSheet` with drag handle, swipe-down to close, focus trap, Esc closes; snaps to content height (max 92dvh) |
| Keyboard | Sticky save bar sits above the on-screen keyboard (`interactive-widget=resizes-content` in viewport); fields scroll into view on focus; correct `inputmode`/`autocomplete` (tel, email, one-time-code) |
| Back behaviour | Every pushed screen has a back chevron in the app bar; Android back / browser back closes an open sheet first (sheet pushes a history entry) |
| Feedback | Toasts sit above the tab bar; `navigator.vibrate(10)` on publish/approve success (Android only, silently ignored elsewhere) |
| Offline | `OfflineBanner` under the app bar; editor keeps typing into the draft queue; Publish disabled offline (FR-APP-001, requirements/04 edge cases) |
| Install | `InstallPrompt` once after first login (Android: `beforeinstallprompt`; iOS: short "Share → Add to Home Screen" sheet) |

## 3. Shell anatomy

### Mobile (< 1024px)

```
┌───────────────────────────────┐
│ status bar (safe area)        │
│ AppBar: ‹ back · title · ⋯    │  translucent, blurred, 56px
├───────────────────────────────┤
│ Large title (collapses)       │
│                               │
│  scrolling content            │  bg --tint, white cards
│                               │
│ [ StickySaveBar when editing ]│
├───────────────────────────────┤
│ 🏠    ✏️    ✉️    📊    👤      │  BottomTabBar 64px + safe area
│ Home  Page  Inbox Stats  Me   │  active: brand + gold dot, badge counts
└───────────────────────────────┘
```

### Desktop (≥ 1024px)

Left `Sidebar` (260px, `--brand-deep`, white text, gold active bar, chapter logo top, user card bottom) + content area (max 1100px) with a page header row (title + primary action). Sheets become right-side panels (forms) or centred dialogs (confirmations).

### Tabs per role

| Role | Tabs (mobile bar / sidebar) |
|---|---|
| Member | Home · My Page · Enquiries · Insights · Profile (FR-APP-002) |
| LT | Home · My Page · Enquiries · Insights · Profile **+ Chapter** (FR-APP-002). Chapter opens the LT hub: Approvals, Members, Membership, Teams, Visitors, Announcements, Analytics, Audit, Terms, Chapter home |
| Super Admin | Dashboard · Chapter (LT hub) · Settings · Activity · Profile |

Badge counts on tabs: new enquiries (Enquiries), pending approvals (Chapter). Six LT tabs at 360px are 60px each (≥ 44px targets, 11px labels); see open decision A1.

## 4. Screens

### Auth (`(auth)` group, no tab bar)

- **Login** `/login`: full-height screen, `--grad-deep` top half with the chapter logo and a one-line welcome; white sheet-style card rising from the bottom holding the password form: email-or-mobile + password + "Forgot password?" (the Email code tab was removed by owner decision D81, 2026-12-09). No CAPTCHA (FR-AUTH-013): lockout and rate-limit messages appear inline. Errors are generic (no account enumeration).
- **2FA** `/login/2fa`, `/login/2fa/setup`: step indicator (1 Scan · 2 Verify · 3 Save recovery codes); QR + "can't scan?" key; recovery codes with Copy/Download and a required "I've saved them" check.
- **Invite** `/invite/[token]`: greeting with the member's name and chapter; set password with a live strength/rules checklist; consent notice (NFR-COMP-001); then straight into the app with a short welcome.
- **Forgot / reset password**: single-field screens, success states that don't reveal whether the account exists.
- Expired/used links: friendly empty-state screen with the next step ("Ask your LT to resend").

### Member app (`/app`)

| Screen | Layout |
|---|---|
| **Home** `/app` | Greeting + avatar. Gradient header holding the **MembershipCard** (wallet-card style: chapter logo, member name, "Member since", expiry date, days-left ring, status pill; renewal prompt within 30 days, FR-MSHIP-006). Below: page status card (Live / Draft / Pending approval, "View my page", "Share"), `CompletenessMeter` with the top 2 tips as tappable rows, new-enquiries row, "Recent changes by the LT" list. |
| **My Page** `/app/page` | Header with page status + Preview button (opens `PhoneFrame` mobile/desktop toggle as a full-screen sheet). List of `SectionCard`s in page order: icon, name, one-line summary, completeness dot, visibility switch (optional sections), drag handle (long-press to reorder; Hero first and footer fixed). Tapping a card pushes the **section editor**: full-screen form, `SaveIndicator` ("Saving… / Saved") in the app bar, `StickySaveBar` with Done. Primary FAB-style bar at the bottom: **Publish** (shows validation sheet with "Go to section" links on error). |
| **Image upload** | Action sheet: Take photo · Choose from gallery → crop screen with fixed aspect (1:1 logo/avatar, 3:1 cover), pinch-zoom → alt-text prompt sheet → upload progress inline on the thumbnail (retry on failure). |
| **Enquiries** `/app/enquiries` | `SegmentedControl` New · Contacted · Converted; list rows (name, service, snippet, relative time, unread dot). Detail: enquirer card with big Call / WhatsApp / Email buttons, message, source, status picker in an action sheet. |
| **Insights** `/app/insights` | Period `SegmentedControl` 7 / 30 / 90 days; 2×2 `StatTile`s (views, calls, WhatsApp, enquiries) with sparkline and change vs previous period; then vCard saves, shares, directions; "Where visitors come from" bar list. |
| **Profile** `/app/profile` | Grouped `ListGroup`s like native settings: My page (Slug, Share & QR), Account (Security, Notifications), Privacy (Download my data), Log out (destructive row). Sub-screens push from the right. |
| **Share** `/app/share` | Large QR card, link with Copy, row of share targets (WhatsApp, LinkedIn, Facebook, native share), share-image previews (1080×1080, 1080×1920) with Download. |

### LT hub (`/lt`, via Chapter tab)

- **Hub home** `/lt`: summary `StatTile`s (pending approvals, expiring in 30 days, new visitors, failed emails), then a grid of hub entries (icon tile + label + count) linking to each LT screen (FR-LT-007).
- **Lists** (members, membership, visitors, audit): search field pinned under the app bar, filter chips in a horizontal scroller, `StackTable` rows on mobile (label/value), full table ≥ 1024px. Row tap pushes detail; bulk/secondary actions in an action sheet.
- **Approvals**: card per item with before/after preview, Approve (primary) / Reject (opens reason sheet). Swipe is not used; buttons are explicit (avoid accidental approvals).
- **Editing a member** (FR-APP-017): same editor as My Page with a persistent gold banner "Editing <member> as <LT role>".
- **Preview as member** (FR-MEM-008): the member's Home rendered read-only with a "Preview, actions disabled" banner.

### Super Admin (`/admin`)

Dashboard (FR-SET-015): health row (DB, Redis, worker, last backup as status pills), failed emails, pending approvals, member totals, recent audit. Settings: mobile = group list → pushed group screen; desktop = left group list + right panel of `ListRow`s (label, helper, control) with a sticky Save bar when dirty.

## 5. States (every screen)

Skeleton matching the final layout on load · empty state (icon tile + sentence + one action) · inline field errors + toast for action errors · success toast/inline check · offline banner · permission-denied screen with a way back to Home.

## 6. Performance budget for the app

- Route-level code splitting per tab; editor, cropper and charts loaded only on their screens (`next/dynamic`).
- No chart library: sparklines and bars are inline SVG components.
- Icons as an inline SVG sprite (port of `html/js/icons.js` line set, shared with the public site); no icon font.
- Fonts shared with the site (one family + Devanagari subset).

## 7. Where it's built (sequencing)

| Sub-phase | App-experience work |
|---|---|
| **0B** | App tokens and components (`design.md` §4 list) incl. `AppShell`, `AppBar`, `BottomTabBar`, `Sidebar`, `BottomSheet`, `ListGroup`, `StatTile`, `MembershipCard` (static), `SegmentedControl`; `/dev/design` shows a full mobile shell mock at 390px and desktop at 1280px |
| **1A–1E** | Auth screens in this design (§4 Auth); role dashboards `/app`, `/lt`, `/admin` rendered inside the real `AppShell` with per-role tabs (placeholder content); `/app/profile/security` as grouped lists |
| **2A–2D** | LT hub lists/details using `StackTable` + sheets; Home `MembershipCard` wired to real dates (2C) |
| **3A** | Manifest, icons, iOS splash, Serwist SW + offline shell, `InstallPrompt`, `OfflineBanner`, View Transitions, large-title collapse (shell layout already exists from 1A) |
| **3B–3F** | Editor screens, uploader, publish flow, share screen, slug screen, approvals |
| **4A, 5D, 6A** | Enquiries inbox, Insights, Settings screens |

Each sub-phase's screens pass the premium checklist in `plan/07-design-responsive.md` and are checked at 360, 390, 768, 1024 and 1280px.

## 8. Open decisions

| # | Question | Assumption |
|---|---|---|
| A1 | LT has 6 bottom tabs (requirement FR-APP-002). Alternative: 5 tabs with Insights moved into Profile/Chapter for roomier labels | Keep 6 as specified |
| A2 | App uses the chapter's navy/gold brand (shared tokens) rather than a separate app colour | Shared brand (`#0B4A6B`) |
