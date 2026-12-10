# Phase 3 — Microsite and Editor

## 3A — PWA app shell

**Goal:** The logged-in experience feels like a mobile app.

**Deliverables:** `src/app/manifest.ts`, maskable icons and iOS splash images; Serwist service worker with offline shell; `InstallPrompt`, `OfflineBanner`; View Transitions and large-title collapse; native-feel checklist from `plan/11-app-experience.md` §2. (The `AppShell` layout with tab bar/sidebar already exists from 1A.)

**Implements:** FR-APP-001, FR-APP-002.

**Key technical decisions:** service worker scoped to `/app`, `/lt`, `/admin` only; public pages are not cached by the SW (CDN handles them).

**Acceptance criteria:**
- Lighthouse PWA installability check passes on `/app` (desktop Chrome on localhost; install on real phones needs HTTPS and is verified in Phase 8C).
- Offline (Playwright `context.setOffline(true)`) → `/app` shows the offline shell, not a browser error.
- At 390px the bottom tab bar shows 5 items (6 for LT); at 1280px the sidebar shows them instead.
- **Smoke:** `pnpm test:smoke` passes.

## 3B — Media pipeline

**Goal:** Safe, fast image and PDF uploads from phone camera or gallery.

**Deliverables:** `ImageUploader` (crop with fixed aspect per kind, preview, alt text prompt); signed upload to private R2 prefix; `media` worker processor (magic-byte check, `sharp` re-encode to WebP, EXIF strip, variants 320/640/1280/1920 + OG 1200×630 for covers); PDF upload with ClamAV scan; `media` table rows.

**Implements:** FR-APP-009, NFR-SEC-006, NFR-PERF-005.

**Key technical decisions:** variants generated once at upload, so public pages never resize on the fly.

**Acceptance criteria:**
- 8 MB phone JPEG → WebP variants created; largest ≤ 400 KB; EXIF GPS absent (test reads metadata).
- `.jpg` file containing HTML/SVG → rejected with "Unsupported file".
- 11 MB image → rejected client-side and server-side.
- Upload without alt text → prompt shown; saving allowed only after alt text or explicit "decorative".
- **Smoke:** `pnpm test:smoke` passes including an avatar upload.

## 3C — Core section editors

**Goal:** Members edit the required sections.

**Deliverables:** `/app/page` section list; editors for Hero/identity, Quick actions (phones, WhatsApp, email, map link, booking link, public toggles), About the business (sanitised rich text), About the member, Products and services (cards, reorder), Contact and location (address, hours, map); auto-save to draft with "Saved" indicator; LT editing banner.

**Implements:** FR-APP-004, FR-APP-010 (services reorder), FR-APP-017, FR-SITE-001 (required sections), FR-SITE-004, FR-SITE-007, FR-SITE-010, FR-SITE-016.

**Key technical decisions:** each section saved independently (`profile_sections.content` JSON validated by a Zod schema per type).

**Acceptance criteria:**
- Editing a field saves the draft within 2 s of stopping typing; reload shows the value.
- `<script>` in About text is stripped (stored value has no script tag).
- LT editing a member shows the banner and writes an `audit_logs` row with before/after.
- Member A calling save-section for Member B's profile → 403.
- **Smoke:** `pnpm test:smoke` passes including editing Hero and adding a service.

## 3D — Optional section editors

**Goal:** Members add the optional sections and toggle/reorder them.

**Deliverables:** editors for Gallery (limit from settings, videos), Who I want to meet, Testimonials (member submits → `pending`), Certificates and awards, Brochure and downloads (PDF), Social links, Payments (UPI + QR), FAQ; section visibility toggles and drag-to-reorder (Hero first and footer last fixed).

**Implements:** FR-SITE-001, FR-SITE-002, FR-SITE-008, FR-SITE-009 (pending state), FR-SITE-011, FR-SEO-008 (FAQ data), FR-APP-010.

**Key technical decisions:** gallery limit read from `settings` (seeded 30) so 6A can change it without code.

**Acceptance criteria:**
- Adding a 31st gallery photo (limit 30) → blocked with message.
- New testimonial saved with status `pending` and not included in the published snapshot.
- Reordering sections persists; Hero cannot be moved.
- **Smoke:** `pnpm test:smoke` passes.

## 3E — Draft, publish, preview, versions, completeness

**Goal:** Members publish safely and can roll back.

**Deliverables:** live preview (`PhoneFrame` mobile / desktop toggle) from draft; Publish action (validate required sections → snapshot to `profile_versions` → copy draft to published → revalidate tags); version history with restore-as-draft (last 10); completeness meter with tips.

**Implements:** FR-APP-005, FR-APP-006, FR-APP-007 (hook for approval), FR-APP-008, FR-APP-011, FR-SITE-018.

**Key technical decisions:** draft and published are separate rows; public queries read only `state='published'`.

**Acceptance criteria:**
- Publish with missing required section → error list with "Go to section" links; nothing published.
- After publish, published row equals draft; `profile_versions` has a new row; 11th publish prunes the oldest.
- Restore version 3 → draft equals that snapshot; public page unchanged until next publish.
- Completeness: profile with only required fields shows < 100% and specific tips.
- **Smoke:** `pnpm test:smoke` passes including publish happy path.

## 3F — Slugs and approval queue

**Goal:** Custom slugs with LT approval, redirects and short links.

**Deliverables:** `/app/profile/slug` (suggestion, live availability, reserved words, cooldown); `slugs` service; `slug_history` + 301 resolution in middleware/route; `/m/[id]` short link; `approvals` service and `/lt/approvals` (slug, first publish, testimonial; before/after preview; approve/reject with reason; self-approval blocked).

**Implements:** FR-SLUG-001–008, FR-LT-001, FR-LT-003, FR-APP-007, FR-APP-015 (slug part).

**Key technical decisions:** approval required flags read from settings (seeded on); old slugs unique in `slug_history` so they are never reused.

**Acceptance criteria:**
- `Shah Interiors` suggests `shah-interiors`; `admin` → "reserved"; taken slug → suggestions with city.
- Requesting a slug creates a pending approval; after LT approves, `/shah-interiors` resolves.
- Changing to `shah-design-studio` → `GET /shah-interiors` returns 301 to `/shah-design-studio`; no redirect chains after a second change.
- `/m/<id>` returns 302 to the current slug.
- Second slug change within 90 days → blocked for member, allowed for LT.
- LT member approving their own slug request → 403.
- First publish with approval on → status pending; page live only after approval.
- **Smoke:** `pnpm test:smoke` passes including request → approve → page resolves.

## 3G — Public member page

**Goal:** The public page: e-card on mobile, one-page website on desktop, fast and crawlable.

**Deliverables:** `(public)/[slug]/page.tsx` (server component, ISR on-demand); site components for all 14 sections + FAQ + summary + last updated; theme layouts and accent; role badges and Chapter service (respecting settings and member hide flag); quick actions with event tracking endpoint; vCard route `/api/vcard/[id]`; QR route `/api/qr/[id]` (SVG/PNG); share sheet in app (`/app/share`, incl. 1080×1080 and 1080×1920 share images); 410 page for hidden members; basic metadata (title, description, canonical, OG).

**Implements:** FR-SITE-001–019, FR-TEAM-004, FR-TEAM-005, FR-TEAM-010, FR-APP-013, FR-SEO-001, FR-SEO-002 (basic), FR-SEO-003, FR-SEO-004.

**Key technical decisions:** only `QuickActions`, `ShareButton` and (later) `EnquiryForm` are client islands; everything else is server-rendered HTML.

**Acceptance criteria:**
- At 390px the page shows the e-card (cover, avatar, name, badges, 4 quick actions, Save contact); at 1280px the desktop layout with section nav.
- `curl` of the page HTML contains the business name, services and contact text (works without JS).
- Page HTML and JSON contain no `registered_on`, `expires_on` or hidden phone (snapshot test greps).
- `/api/vcard/<id>` returns `text/vcard` that imports on iOS/Android (manual check) and parses with a vCard library (test).
- Suspended member's slug → 410 with the polite page.
- Badges hidden when setting `member_page.show_badges=false` or member `hide_badges=true` (if allowed).
- Lighthouse mobile on a seeded page: Performance ≥ 90, SEO 100.
- **Smoke:** `pnpm test:smoke` passes; seeded member page returns 200 at both viewports with no console errors.

## Phase 3 Exit Checklist

- [x] 3A–3G acceptance criteria met (except the Lighthouse check below)
- [x] Smoke tests passed and recorded for every sub-phase
- [x] Privacy snapshot test green (no membership dates or hidden contacts on public pages)
- [ ] Lighthouse budgets met on a member page — not run yet: needs owner OK to download Lighthouse (D61)
- [x] dev/ files updated
