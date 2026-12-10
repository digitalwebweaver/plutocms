# 03 — Member Microsite (Public Page)

## Purpose

Each member's public one-page website at `chapterdomain.com/<slug>`: a full website on desktop and an e-visiting card on mobile, shareable on social media and built for SEO.

## User stories

- As a visitor opening a member link on my phone, I see an e-visiting card with one-tap Call, WhatsApp, Email, Directions and Save contact.
- As a visitor on a laptop, I see a complete one-page business website.
- As a member, I choose which optional sections appear and in what order.
- As a visitor, I send an enquiry from the page.

## Functional requirements

| ID | Requirement |
|---|---|
| FR-SITE-001 | The page has 14 section types (table below). Required sections are always shown; optional sections can be toggled on/off by the member. |
| FR-SITE-002 | Members can reorder sections (except Hero first and Chapter footer last). |
| FR-SITE-003 | Below 768px the top of the page renders as an e-visiting card (cover, avatar, name, designation, business, role badges, quick actions, Save contact); above, it renders as a desktop one-page site with section navigation. |
| FR-SITE-004 | Quick actions: Call (`tel:`), WhatsApp (`wa.me` link), Email (`mailto:` or click-to-reveal per FR-SITE-016), Directions (Google Maps link), Save contact, Share, Book appointment (external link, optional). Each tap is tracked (FR-APP-012). |
| FR-SITE-005 | "Save contact" downloads a vCard 3.0 (`.vcf`) with name, business, designation, phones, email, website, address and photo. |
| FR-SITE-006 | Each page has an auto-generated QR code (SVG and PNG) pointing to the short link (FR-SLUG-006), downloadable from the app. |
| FR-SITE-007 | Products/services: cards with image, title, description, optional price or "price on request", enquiry button pre-filling the enquiry form with the service name. Minimum 1 required to publish. |
| FR-SITE-008 | Gallery: up to the configured limit (default 30 photos, FR-SET-003), YouTube/Instagram video embeds (loaded on click, privacy-friendly), albums. |
| FR-SITE-009 | Testimonials are shown only after LT approval (FR-LT-003); only approved testimonials appear in structured data. |
| FR-SITE-010 | Contact and location: address, embedded map (loaded on click), business hours, phones, email, enquiry form (FR-NOTIF-001). |
| FR-SITE-011 | Payments: UPI ID with QR; bank details shown only on request (not in page HTML). |
| FR-SITE-012 | Chapter footer (always on): chapter logo, "Proud member of <chapter>", meeting day, links to chapter site and "Visit / Join our chapter". |
| FR-SITE-013 | Member pages share the chapter website's look (fonts, header/footer style, colours from the chapter HTML template), so each page feels like part of the chapter site. Within that, members pick one of the chapter-approved layouts and an accent colour from the approved palette (configured in FR-SET-002). |
| FR-SITE-014 | Chapter role badges and the "Chapter service" history (FR-TEAM-004/005) appear in the hero and as a section, subject to FR-SET-003 toggles. |
| FR-SITE-015 | "Member since <year>" may show publicly (toggle FR-SET-003). Membership expiry date never appears publicly or in page HTML (FR-MSHIP-004). |
| FR-SITE-016 | Members control which phone numbers and email are public; email is shown via click-to-reveal to reduce scraping. |
| FR-SITE-017 | A "last updated" date is visible on the page (FR-SEO-012). |
| FR-SITE-018 | Only the last *published* version is public; drafts are never served. |
| FR-SITE-019 | Pages of suspended/deactivated members follow FR-MEM-006. |

### Section types

| # | Section | Fields | Required |
|---|---|---|---|
| 1 | Hero / identity | Cover banner, profile photo, business logo, member name, designation, business name, tagline, category, city | Yes |
| 2 | Quick actions | See FR-SITE-004 | Yes |
| 3 | About the business | Story (rich text), year founded, team size, service areas, languages spoken | Yes |
| 4 | About the member | Bio, years of experience, qualifications, chapter role, member since | Yes |
| 5 | Products and services | See FR-SITE-007 | Yes (min 1) |
| 6 | Gallery | See FR-SITE-008 | Optional |
| 7 | Who I want to meet | Ideal client, ideal referral partner, top 3 referral asks, referral keywords | Optional (recommended) |
| 8 | Testimonials | Client name, company, quote, rating, photo | Optional |
| 9 | Certificates and awards | Images, awards, memberships, registrations (GST, ISO, MSME/Udyam) | Optional |
| 10 | Brochure and downloads | PDFs: brochure, catalogue, price list, company profile | Optional |
| 11 | Social links | Website, LinkedIn, Instagram, Facebook, YouTube, X, Google Business Profile, JustDial/IndiaMART | Optional |
| 12 | Contact and location | See FR-SITE-010 | Yes |
| 13 | Payments | See FR-SITE-011 | Optional |
| 14 | Chapter footer | See FR-SITE-012 | Always on |

Plus an FAQ block (question/answer pairs) used for AEO (FR-SEO-008), shown within "About the business" or as its own block.

## Business rules

- Publishing requires all required sections to be valid.
- Rich text is sanitised (allow-list: paragraphs, bold, italic, lists, links with `rel="nofollow noopener"`).

## Key screens

- `/[slug]` public page (mobile card / desktop site), `/[slug]` 410 page for hidden members, `/m/[id]` short link redirect.

## Data touched

`profiles`, `profile_sections`, `services`, `media`, `social_links`, `testimonials`, `team_assignments`, `members`, `page_events`

## Edge cases

- Member with no cover image → branded default cover per theme.
- Very long business names → wrap with `text-wrap: balance`, no truncation in H1.
- Video embed provider unavailable → show thumbnail and link.
- Visitor with JavaScript disabled → all content readable; only share/vCard islands degrade to plain links.

## Open questions / to clarify

- "Book appointment": external link only (assumed) or a built-in booking flow? Not discussed further; built-in booking is out of scope.
