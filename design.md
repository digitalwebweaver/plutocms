# Design System — Chapter Member Microsite CMS

The product has **two design surfaces** that share one brand:

| Surface | What | Design source |
|---|---|---|
| **Public site** | Chapter home, about, leadership, events, gallery, contact, directory, and every member's public page `/<slug>` | **The owner's chapter website template in `html/`** (LVB Pluto). The template wins on every public page. Member pages must look like part of this site (FR-SITE-013). |
| **App** (logged in) | Login and auth screens, member app `/app`, LT panel `/lt`, Super Admin `/admin` | **This file + `plan/11-app-experience.md`.** The template is *not* the design for the app. The app is its own native-feeling, mobile-first PWA design, using the shared brand tokens below. |

Light theme only. Tailwind CSS v4: tokens live in `@theme` in `src/app/globals.css` (no `tailwind.config.ts`; v4 is configured in CSS) and become utilities (`bg-brand`, `text-muted`, `rounded-card`, `shadow-btn` …). Hex colours exist only in `globals.css`. This file is the single source of truth for tokens; `plan/11-app-experience.md` is the source for app-shell behaviour and screens.

## 1. Shared brand tokens (from the template `html/css/style.css`)

### Colour

| Token | Value | Template name | Use |
|---|---|---|---|
| `--brand` | `#0B4A6B` | `--navy` | Primary buttons, active tab, links, focus ring, PWA `themeColor` |
| `--brand-strong` | `#083753` | `--navy-800` | Hover/pressed brand |
| `--brand-deep` | `#062A3F` | `--navy-900` | Dark bands (hero shade, footer, app Home header) |
| `--brand-2` | `#1A6E9C` | `--blue` | Gradient end, secondary accents |
| `--sky` | `#4BA8D8` | `--sky` | Decorative highlights only (not text) |
| `--brand-soft` | `#E4EFF6` | `--blue-100` | Selected rows, tags, chips |
| `--tint` | `#F3F8FB` | `--blue-50` | App background, tinted sections |
| `--accent` | `#E3A33B` | `--gold` | Active-tab dot, lead badges, highlights. **Decorative only:** 2.1:1 on white, never for text |
| `--accent-soft` | `#FCF1DC` | `--gold-soft` | Accent backgrounds |
| `--surface` | `#FFFFFF` | — | Cards, sheets, inputs, public page background |
| `--ink` | `#0E2433` | `--ink` | Primary text |
| `--muted` | `#4A5B67` | `--ink-2` | Secondary text, labels (AA at all sizes) |
| `--subtle` | `#5A6B77` | `--ink-3` | Placeholder, meta. 4.7:1 on brand-soft (7A: darkened from #6B7C88 to pass AA everywhere) |
| `--line` | `#E1E9EF` | `--line` | Borders, dividers |
| `--line-strong` | `#CFDCE5` | `--line-2` | Input borders, stronger dividers |
| `--success` | `#1F7A3A` on `#E5F4E4` | — | Active, published, "available" |
| `--warning` | `#8A5A0B` on `#FCF1DC` | — | Expiring soon, draft |
| `--danger` | `#A10E16` on `#FBE6E2` | — | Expired, errors, destructive |
| `--whatsapp` | `#25D366` | — | WhatsApp button only (with dark icon/text) |

Gradients: `--grad: linear-gradient(135deg, #0B4A6B, #1A6E9C)`; `--grad-deep: linear-gradient(135deg, #062A3F 0%, #0B4A6B 60%, #1A6E9C 100%)`.

Member page accents: members pick one of 3–5 approved layouts and an accent from the approved palette (FR-SITE-013, FR-SET-002). The accent replaces `--brand` on that member's page only; contrast rules still apply (accent must reach 4.5:1 with white text or it is rejected in settings).

Contrast: body text ≥ 4.5:1, large text and UI ≥ 3:1 (WCAG 2.1 AA).

### Typography

| Role | Font | Size / line-height | Weight |
|---|---|---|---|
| Display (site hero, member H1) | Plus Jakarta Sans | `clamp(30px, 8.4vw, 52px)` / 1.05, `text-wrap: balance` | 800 |
| H2 | Plus Jakarta Sans | `clamp(26px, 4vw, 40px)` / 1.1 | 800 |
| H3 / card title | Plus Jakarta Sans | 17–19px / 1.25 | 700 |
| App large title | Plus Jakarta Sans | 28px / 1.15, collapses to 17px in the app bar | 800 |
| Body | Plus Jakarta Sans | 16px / 1.6 (site lead 15.5–17px), max 68ch | 400–500 |
| Small / labels | Plus Jakarta Sans | 13–14px / 1.4 | 600–700 |
| Hindi / Devanagari | Noto Sans Devanagari | inherits | 500–600 |
| Slugs, URLs, codes | system monospace (`ui-monospace, SFMono-Regular, Menlo, monospace`) | 0.9em | 500 |

Plus Jakarta Sans via `next/font/google` (self-hosted, `display: swap`, subset `latin`). The Hindi tagline uses the device's own Devanagari font (Noto Sans Devanagari on Android, Nirmala UI on Windows, Kohinoor on Apple), so no 120 KB download. Never below 11px (tab labels), never below 13px for body copy. Sentence case labels.

### Spacing, radius, elevation, motion

- Spacing scale (4px base): 4, 8, 12, 16, 20, 24, 32, 40, 56, 72. Page gutter `clamp(16px, 4vw, 32px)`; max content width 1240px (site), 1100px (app content area).
- Radius: small 10px (chips, small buttons), 16px (cards, inputs), 24px (sheets, large panels, app Home header), 999px (pills).
- Shadows: `sm` `0 1px 2px rgba(6,42,63,.06), 0 2px 8px -2px rgba(6,42,63,.06)`; `md` `0 18px 40px -18px rgba(6,42,63,.28)`; `brand` `0 22px 44px -18px rgba(11,74,107,.45)` (primary FAB / hero cards only).
- Easing: `--ease: cubic-bezier(.2,.7,.2,1)` (default), `--spring: cubic-bezier(.34,1.56,.64,1)` (press/tab feedback only).
- Durations: 150–200ms for press/toggle, 250–300ms for screen and sheet transitions. Everything respects `prefers-reduced-motion` (transitions become instant fades).

### Breakpoints

Tailwind defaults `sm` 640, `md` 768, `lg` 1024, `xl` 1280, plus `nav` 900 (the template's header/tab-bar switch).

| Switch | Width |
|---|---|
| Public site header ↔ mobile tab bar (template behaviour) | 900px |
| Member public page: e-card ↔ desktop one-page site (FR-SITE-003) | 768px |
| App: bottom tab bar ↔ sidebar | 1024px |

## 2. Shared component conventions

- **Touch targets** ≥ 44×44px. Inputs 16px font (no iOS zoom), min-height 48px.
- **Focus:** visible 3px `--brand` outline with 2px offset on every interactive element (`:focus-visible`).
- **Buttons:** pill-shaped like the template (`rounded-full`, 48px / 44px small): primary (`bg-grad`, white text), secondary (surface + `--line-strong` border), ghost, destructive, light (white on dark bands). One primary per view. Links styled as buttons use `buttonClass()`.
- **Cards:** surface, 1px `--line` border, 16px radius, 16–20px padding.
- **Status pills:** `StatusPill`: active / expiring / expired / on-hold / ended / draft / published / pending / new / contacted / converted.
- **Role badges:** `RoleBadge`: navy pill with gold dot; lead variant gold fill with ink text. Text e.g. "Visitor Host Lead · Jan–Jun 2027".
- **Switches:** `role="switch"` + `aria-checked`, brand when on.
- **States:** empty = icon tile + one sentence + one action; loading = skeletons matching the final layout (no full-page spinners); errors inline under the field + toast for actions; success = toast or inline check.
- **Forms:** one column on mobile, label above input, helper text below, errors in `--danger`. Inputs use the template's tinted fill (`bg-tint`) that turns white with a soft ring on focus.
- **Grids:** always set a base column (`grid grid-cols-1 … lg:grid-cols-2`). A bare `grid` sizes its column to the widest content and causes horizontal scroll on phones.
- **Native first:** `<select>` for pickers, `<input type=checkbox role=switch>` for switches, `<dialog>` for sheets and dialogs (focus trap, Esc, top layer built in).

## 3. Public site (follows the template)

Rebuild the template's markup as server components using the tokens above; keep its look (top bar with Hindi tagline, header, mobile tab bar, footer CTA band, section heads with label + H2 + lead, `tile` icon squares, member cards, profile sheet). Replace its client-side rendering with server-rendered HTML (FR-SEO-001) and its JS with small islands only.

| Page | Template file |
|---|---|
| Chapter home `/` | `html/index.html`, `js/home.js` |
| About, Leadership, Events, Gallery, Contact | `html/about.html` … `html/contact.html` |
| Directory | `html/members.html`, `js/pages/members.js` |
| Member public page `/<slug>` | `html/member.html`, `js/pages/member.js` (hero, facts strip, sticky section nav, content + contact sidebar, mobile bottom action bar). Extended for the 14 section types in `requirements/03`, and for the < 768px e-card top (FR-SITE-003). |

Site components: `SiteHeader`, `SiteTabBar`, `SiteFooter`, `SectionHead`, `MemberCard`, `MemberHero`, `QuickActions`, `ChapterFooter`, `SectionShell`, `MobileActionBar`.

## 4. App (logged-in PWA)

Full behaviour, shell anatomy and per-screen specs: **`plan/11-app-experience.md`**. Visual rules:

- Background `--tint`, white cards. That gives depth without heavy shadows and separates "the app" from the white public site.
- Mobile: translucent white app bar (`backdrop-filter: blur(16px)`, 95% white), large title that collapses on scroll; bottom tab bar with the active tab in `--brand` and a gold dot; bottom sheets (24px top radius, drag handle) for all secondary actions and pickers.
- Home header: `--grad-deep` band with the membership card (wallet-card style) overlapping into the content.
- Desktop (≥ 1024px): left sidebar (navy-deep, white text, gold active indicator), content max 1100px, sheets become right-side panels or centred dialogs.

Built in 0B (`src/components/ui`, `src/components/app`, `src/components/site`): `Icon` (64 line icons from `html/js/icons.js` + app extras), `Button`, `Field`, `Input`, `Textarea`, `Select`, `Switch`, `Checkbox`, `SegmentedControl`, `Card`, `PageHeader`, `StatTile`, `StatusPill`, `RoleBadge`, `Tag`, `Tile`, `EmptyState`, `Skeleton`, `Spinner`, `Toast`/`Toaster`, `Dialog`, `BottomSheet`, `StackTable`, `ListGroup`/`ListRow`, `AppShell`, `AppBar`, `AppPage`, `BottomTabBar`, `Sidebar`, `MembershipCard`, `CompletenessMeter`, `SectionHead`. Review them at `/dev/design` and `/dev/design/shell` (dev only).

Built with the feature that needs them: `ImageUploader` (3B), `SectionCard`, `StickySaveBar`, `SaveIndicator`, `PhoneFrame` (3C/3E), `OfflineBanner`, `InstallPrompt` (3A), site components `SiteHeader`, `SiteTabBar`, `SiteFooter`, `MemberCard`, `MemberHero`, `QuickActions`, `ChapterFooter`, `MobileActionBar` (3G/5A, converted from the template with real data).

Full app component list: `AppShell`, `AppBar` (large/collapsed title, back, actions), `BottomTabBar`, `Sidebar`, `BottomSheet`, `ActionSheet`, `ListGroup`/`ListRow` (grouped settings-style lists), `StatTile`, `MembershipCard`, `CompletenessMeter`, `SectionCard` (editor), `StickySaveBar`, `SaveIndicator`, `OfflineBanner`, `InstallPrompt`, `PhoneFrame` (live preview), `ImageUploader` (crop + preview), `StackTable`, `PageHeader`, `EmptyState`, `Skeleton`, `Toast`, `Dialog`, `Tabs`/`SegmentedControl`, plus the shared primitives `Button`, `Input`, `Textarea`, `Select`, `Switch`, `Checkbox`, `Card`, `StatusPill`, `RoleBadge`, `Tag`.

## 5. Page-setup boilerplate

```tsx
// src/app/(public)/[slug]/page.tsx — public member page
export const revalidate = false; // on-demand ISR via revalidateTag on publish
export async function generateMetadata({ params }) { /* see plan/06-seo-aeo.md */ }
export default async function MemberPage({ params }) {
  // server component; client JS only in QuickActions / ShareButton / EnquiryForm islands
}
```

```tsx
// src/app/(app)/layout.tsx — authenticated app shell (also (lt), (admin))
// requireSession() → <AppShell tabs={tabsFor(actor)}> (BottomTabBar < 1024px, Sidebar ≥ 1024px)
```

- Root layout: `<html lang="en">`, fonts via `next/font`, `viewport` export `width=device-width, initial-scale=1, viewport-fit=cover`, `themeColor` `#0B4A6B`.
- Public pages ship no app code; app route groups never import site components except `PhoneFrame` preview rendering.
- All images through `next/image` with explicit `sizes`; cover image `priority`.
