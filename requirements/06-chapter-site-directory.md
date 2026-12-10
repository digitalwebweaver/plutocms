# 06 — Chapter Site and Member Directory

## Purpose

The chapter's own website (built from the owner's existing HTML template) acts as the hub linking all member pages, and a public directory lets visitors find members by category and city.

## User stories

- As a visitor, I land on the chapter home page, learn about the chapter, its meeting, LT and teams, and can request to visit.
- As a visitor, I browse or search the member directory by category.
- As a visitor searching Google for "interior designers Vadodara", I find the chapter's category page listing member pages.

## Functional requirements

| ID | Requirement |
|---|---|
| FR-CHAP-001 | The chapter home page at `/` is built from the existing HTML template as React components, with editable content blocks: hero, about the chapter, meeting details (day, time, venue), LT team, chapter teams (FR-TEAM-006), gallery, events, testimonials, "Visit the chapter" form. |
| FR-CHAP-002 | Home page blocks are editable by Super Admin and by LT roles allowed in settings (FR-SET-009; default: all LT). |
| FR-CHAP-003 | Public member directory at `/members` (owner decision 2026-12-08: keeps the current site's address) lists all active, published members (card: photo/logo, name, business, category, city, link), with search and category filter. |
| FR-CHAP-004 | Category pages `/members/<category-slug>` and category + city pages `/members/<category-slug>-<city-slug>` are generated for categories with at least one published member. |
| FR-CHAP-005 | Each member page links back to its category page and the chapter home page, and shows "Other members in this chapter" (3–6 links) for internal linking (FR-SEO-007). |
| FR-CHAP-006 | "Visit the chapter" and "Join the chapter" forms create visitor/join enquiries for the LT (FR-LT-004). |
| FR-CHAP-007 | Hidden members (suspended, deactivated, unpublished) never appear in the directory, category pages or "other members" links. |

## Business rules

- Directory order: alphabetical by business name by default.
- Directory pages are statically generated and revalidated when any member publishes or changes status.

## Key screens

`/`, `/members`, `/members/[category]`, `/visit`, `/join` (`/directory` → 301 to `/members`)

## Data touched

`chapters`, `chapter_content_blocks`, `members`, `profiles`, `categories`, `enquiries`, `chapter_teams`, `team_assignments`

## Edge cases

- Category with zero published members → page not generated; old URL returns 404 and is removed from the sitemap.
- Existing HTML template uses assets or scripts that hurt performance → rebuilt to meet NFR-PERF targets.

## Open questions / to clarify

- The existing chapter HTML template is in the repo at `html/` (public website only; the logged-in app has its own design, `plan/11-app-experience.md`).
- Events: simple list of upcoming events (assumed) or full event management? Assumed simple editable list.
