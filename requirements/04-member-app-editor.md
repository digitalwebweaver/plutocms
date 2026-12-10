# 04 — Member App and Editor (PWA)

## Purpose

After login, members (and LT) use an installable Progressive Web App that feels like a mobile app, to edit their page, see enquiries and insights, and share their page.

## User stories

- As a member, I install the app to my phone's home screen and open it full-screen.
- As a member, I edit my page section by section, preview it as the mobile card or desktop site, and publish when ready.
- As a member, I take a photo with my camera, crop it and upload it as my logo.
- As a member, I see how complete my profile is and what to add next.
- As a member, I see views, calls, WhatsApp taps and vCard saves for the last 30 days.
- As a member, I share my page link, QR code or a ready-made share image to WhatsApp and LinkedIn.

## Functional requirements

| ID | Requirement |
|---|---|
| FR-APP-001 | The app is an installable PWA (web manifest, icons, splash, theme colour `#0B4A6B`, service worker via Serwist) with an offline shell page; "Add to Home Screen" prompt shown once after first login. |
| FR-APP-002 | The app has its own native-app design (no HTML template; spec in `plan/11-app-experience.md`): on phones it opens and behaves like an installed app. Mobile navigation: bottom tab bar Home, My Page, Enquiries, Insights, Profile (LT adds a Chapter tab). Desktop: sidebar with the same items. |
| FR-APP-003 | Home shows: membership card (own registration date, expiry date, days left, status, renewal prompt within 30 days, FR-MSHIP-006), profile completeness, new enquiries count, page live/draft state, recent LT edits. |
| FR-APP-004 | Section-by-section editor: one card per section with a simple form; no free-form page builder or code. |
| FR-APP-005 | Live preview toggle showing the page as mobile card or desktop site, rendered from the draft. |
| FR-APP-006 | Draft and publish: changes auto-save to a draft (debounced, with "Saved" indicator); Publish validates required sections and makes the draft public, then triggers page revalidation (FR-SEO-010). |
| FR-APP-007 | First publish requires LT approval when the approval setting is on (FR-SET-008); later edits go live on Publish. |
| FR-APP-008 | Version history: last 10 published versions kept; member can restore any of them as a new draft. |
| FR-APP-009 | Image upload from camera or gallery with crop (fixed aspect for logo 1:1, cover 3:1, avatar 1:1), client-side preview, server-side re-encode to WebP, EXIF stripped, max 10 MB per file; alt text prompted for every image. |
| FR-APP-010 | Drag to reorder sections, services and gallery items; toggle optional sections on/off. |
| FR-APP-011 | Profile completeness meter (0–100%) with specific tips (e.g. "Add 3 gallery photos", "Add an FAQ"). |
| FR-APP-012 | Insights (last 7/30/90 days): page views, unique visitors, Call/WhatsApp/Email/Directions taps, vCard saves, shares, enquiries, top traffic sources (referrer category). Collected via first-party `page_events` without third-party trackers. |
| FR-APP-013 | Share sheet: copy link, WhatsApp, LinkedIn, Facebook, download QR (PNG/SVG), download share image card (1080×1080 and 1080×1920 for status/stories). |
| FR-APP-014 | Enquiry inbox (FR-NOTIF-003) with lead status new / contacted / converted. |
| FR-APP-015 | Profile tab: slug request (FR-SLUG-001), security settings (FR-AUTH-010/016), notification settings, download my data (NFR-COMP-002), log out. |
| FR-APP-016 | Push notifications (web push) for new enquiries, LT edits and approval results, if the member allows them. |
| FR-APP-017 | When an LT member edits someone's profile, they use the same editor, with a banner "Editing <member> as <LT role>". |

## Business rules

- Only the profile owner and LT/Super Admin can edit a profile (ROLE matrix).
- A draft edited by both the member and the LT at the same time: last write wins per section, with a conflict warning if the section changed since it was opened.

## Key screens

`/app` (Home), `/app/page` (editor), `/app/page/preview`, `/app/enquiries`, `/app/insights`, `/app/profile`, `/app/share`

## Data touched

`profiles`, `profile_sections`, `profile_versions`, `services`, `media`, `social_links`, `page_events`, `enquiries`, `push_subscriptions`, `members`

## Edge cases

- Upload over slow 3G → resumable/chunked upload or clear retry; draft unaffected.
- Publish fails validation → errors listed per section with "Go to section" links.
- PWA used offline → editor shows "You're offline, changes will save when you reconnect"; publish disabled offline.

## Open questions / to clarify

- Should insights show visitor city? (Not discussed; assumed no, only referrer category.)
