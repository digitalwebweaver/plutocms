# Requirements Overview

## Product summary

A CMS behind the business-networking chapter's website. Every chapter member gets a one-page business microsite at `chapterdomain.com/<slug>`. It works as a full desktop website and as a mobile e-visiting card. Members update their page from an app-like PWA. The Leadership Team (LT: President, Vice President, Secretary, Treasurer) manages all members, and a Super Admin (Digital Web Weaver) manages the whole site through settings. The owner's existing chapter website HTML becomes the chapter home page.

## Goals

- G1: Give every member, especially new ones without a website, a professional, shareable web presence.
- G2: Let members update their own page easily from a phone.
- G3: Let the LT manage every member profile, membership dates and chapter teams from one place.
- G4: Rank members and businesses well on Google and make them discoverable and citable by AI engines (SEO + AEO).
- G5: Fast loading on mobile networks.
- G6: Grow the chapter's brand: every member page promotes the chapter and offers a "Visit / Join our chapter" path.

## Target users

| User | Description |
|---|---|
| Super Admin | Digital Web Weaver, the platform owner and operator |
| LT members | President, Vice President, Secretary, Treasurer of the chapter for the current term |
| Members | Chapter members (around 30 per chapter) |
| Public visitors | Prospects, clients, search engines, AI crawlers, people opening shared links |

## Scope

**In scope**
- Authentication, RBAC, account lifecycle (invite, activate, deactivate, suspend)
- Member management and onboarding by the LT, including bulk import
- Member microsite with 14 sections, themes, vCard, QR, enquiry form; mobile e-card and desktop views
- Member PWA editor: draft/publish, live preview, versions, media uploads, completeness meter, insights, share tools
- Custom slugs with LT approval and 301 redirects
- Chapter home page (from existing HTML) and public member directory with category/city pages
- LT admin panel: approval queue, visitor/join enquiries, announcements, analytics, audit log
- Membership tracking: registration and expiry dates, status, renewal history, reminders
- Chapter teams and public role badges
- Email notifications: expiry reminders, member enquiries, security emails; suppressed for disabled/suspended members
- Super Admin settings for the whole site, including the badge visibility toggle
- SEO and AEO: metadata, JSON-LD, sitemaps, robots, llms.txt, Core Web Vitals targets

**Out of scope (current release)**, listed in the plan as "revisit later"
- Multilingual (Gujarati/Hindi) sections
- Custom member domains
- WhatsApp Business API alerts
- Multi-chapter operation (data model is ready via `chapter_id`, but not built or exposed)
- Paid add-ons and online payments for memberships
- Native app store apps
- Extra in-app access for chapter teams (teams get badges only)

## Requirements index

| File | Area | ID prefix |
|---|---|---|
| [01-auth-user-management.md](01-auth-user-management.md) | Authentication, sessions, account lifecycle | FR-AUTH |
| [02-member-management.md](02-member-management.md) | Member records, onboarding, import | FR-MEM |
| [03-member-microsite.md](03-member-microsite.md) | Public member page | FR-SITE |
| [04-member-app-editor.md](04-member-app-editor.md) | PWA, editor, insights, sharing | FR-APP |
| [05-slugs-urls.md](05-slugs-urls.md) | Slugs, redirects, short links | FR-SLUG |
| [06-chapter-site-directory.md](06-chapter-site-directory.md) | Chapter home page, directory | FR-CHAP |
| [07-lt-admin-panel.md](07-lt-admin-panel.md) | Approvals, visitor enquiries, announcements, analytics, audit | FR-LT |
| [08-membership-tracking.md](08-membership-tracking.md) | Registration/expiry dates, renewals | FR-MSHIP |
| [09-chapter-teams-badges.md](09-chapter-teams-badges.md) | Teams and role badges | FR-TEAM |
| [10-enquiries-notifications.md](10-enquiries-notifications.md) | Enquiries, inbox, email notifications | FR-NOTIF |
| [11-super-admin-settings.md](11-super-admin-settings.md) | Site-wide settings | FR-SET |
| [12-seo-aeo.md](12-seo-aeo.md) | Search and AI-engine optimisation | FR-SEO |
| [13-non-functional.md](13-non-functional.md) | Performance, security, availability, a11y, compliance | NFR |
| [14-user-roles-permissions.md](14-user-roles-permissions.md) | Roles and permission matrix | ROLE |

## Decisions already made

- Framework: Next.js 15 + TypeScript; database MySQL 8 in production (MariaDB 10.4 via XAMPP for local development; schema kept compatible with both). (Laravel was considered and replaced.)
- Hosting: VPS in India with Coolify, behind Cloudflare (assumed; Vercel Hobby excluded because it allows non-commercial use only).
- All four LT roles have edit access to every member (assumed; see open questions).
- Members can see their own registration and expiry dates; nobody else's; never public.
- Email notifications for expiry and for enquiries; none for disabled or suspended members.
- Chapter teams get public badges only, no extra access.
- Super Admin has a full settings area, including a toggle to show or hide badges.

## Global open questions / to clarify

- Q1: LT access: four LT roles were named, but "these three LTs" was also said. Do all four get full member-edit access? (Assumed: yes.)
- Q2: Do member edits go live instantly, or do first publish and slug changes need LT approval? (Assumed: first publish, slug changes and testimonials need approval; later edits go live instantly.)
- Q3: Final domain for the chapter site and member pages.
- Q4: One chapter only, or a multi-chapter product later?
- Q5: Free for all members, or free basic page plus paid add-ons?
- Q6 ✅ (2026-12-08): page hidden, data kept; rejoining = reactivation. No alumni status.
- Q7: Hosting confirmation: VPS + Coolify (assumed) or Vercel Pro.
- Q8: Default grace period after expiry (setting exists; default value not decided; assumed 15 days).
