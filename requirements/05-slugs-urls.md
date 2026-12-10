# 05 — Slugs and URLs

## Purpose

Every member chooses a custom URL, normally their business name, on the chapter domain as a path (not a subdomain) so pages inherit the domain's search authority.

## User stories

- As a member, I type my business name and see a suggested slug with live availability.
- As the LT, I approve slug requests to prevent misuse or impersonation.
- As a visitor with an old link, I still reach the member's page after they change their slug.

## Functional requirements

| ID | Requirement |
|---|---|
| FR-SLUG-001 | Member pages live at `https://<chapter-domain>/<slug>`. |
| FR-SLUG-002 | Slug rules: lowercase a–z, 0–9 and hyphens; 3–40 characters; no leading/trailing/double hyphens. The app suggests a slug from the business name and checks availability as the member types. |
| FR-SLUG-003 | Reserved words are blocked: `admin`, `login`, `logout`, `app`, `lt`, `api`, `members`, `directory`, `join`, `visit`, `events`, `about`, `contact`, `leadership`, `gallery`, `chapter`, `dev`, `blog`, `sitemap`, `sitemap.xml`, `robots.txt`, `llms.txt`, `m`, `invite`, `settings`, `dashboard`, plus any list configured in FR-SET-008. |
| FR-SLUG-004 | New slugs and slug changes go to the LT approval queue (FR-LT-001) when approval is on; until approved the member keeps the old slug (or a temporary `/m/<id>` link for first publish). |
| FR-SLUG-005 | When a slug changes, the old slug 301-redirects to the new one permanently; old slugs are never reassigned to another member. |
| FR-SLUG-006 | Each member has a permanent short link `/m/<member-id>` that 302-redirects to the current slug; QR codes point to it. |
| FR-SLUG-007 | Slug changes are limited to one per cooldown period (default 90 days, FR-SET-008); LT and Super Admin can override. |
| FR-SLUG-008 | Slugs of suspended/deactivated members stay reserved (FR-MEM-006). |

## Business rules

- If a desired slug is taken, suggest alternatives (e.g. append city: `shah-interiors-vadodara`).
- Slug uniqueness is case-insensitive and enforced by a DB unique index.

## Key screens

Slug field in `/app/profile/slug`; approval in `/lt/approvals`.

## Data touched

`members.slug`, `slug_history`, `approvals`

## Edge cases

- Two members request the same slug at the same time → first approved wins; second gets "taken" and suggestions.
- Redirect chains (A→B→C) → always resolve directly to the current slug (no chains).

## Open questions / to clarify

- Custom member domains: out of scope now (revisit later).
