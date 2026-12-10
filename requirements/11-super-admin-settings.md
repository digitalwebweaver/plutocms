# 11 — Super Admin Settings

## Purpose

A full Settings area that lets the Super Admin run the whole site without code changes. Settings apply chapter-wide; where a setting allows it, the LT or a member can override it for their own page.

## User stories

- As the Super Admin, I turn chapter role badges off across all member pages.
- As the Super Admin, I change the reminder schedule and grace period.
- As the Super Admin, I edit the enquiry email template and send myself a test.
- As the Super Admin, I put the site into maintenance mode during a migration.

## Functional requirements

| ID | Group | Settings |
|---|---|---|
| FR-SET-001 | General | Chapter name, logo, favicon, domain, contact details, meeting day/time/venue, time zone (default Asia/Kolkata), date format |
| FR-SET-002 | Branding and themes | Brand colours, fonts (from design.md options), which member page layouts are available (3–5), approved accent colours, allow custom accent (yes/no), footer text |
| FR-SET-003 | Member page display | Show/hide chapter role badges; show/hide "Chapter service" history; show/hide "Member since"; show/hide chapter footer elements; testimonials section on/off; payments section on/off; which optional sections are allowed; gallery photo limit (default 30); allow members to hide their own badges (yes/no, default no) |
| FR-SET-004 | Membership | Reminder days (default 30, 7, 0); expiring-soon threshold (default 30 days); grace period (assumed default 15 days); auto-hide page after grace (default off); members see their own dates (default on) |
| FR-SET-005 | Chapter teams | Default team list, default term length (months), lead title per team |
| FR-SET-006 | Notifications | Sender name and email, which email types are enabled, editable templates with preview and send-test, LT recipients for visitor/join enquiries and alerts |
| FR-SET-007 | Roles and access | Member self-registration on/off (default off); require 2FA for LT and Super Admin (default on, can be switched off by the Super Admin); LT term dates overview |
| FR-SET-008 | Approvals | Require approval for new slugs, slug changes, first publish, testimonials (all default on); slug change cooldown (default 90 days); extra reserved words |
| FR-SET-009 | Chapter home page | Which LT roles can edit the chapter home page (default all LT) |
| FR-SET-010 | Security | Password rules, session timeouts (admin/LT and member), failed-login lockout threshold and duration, rate-limit thresholds for public forms, admin IP allow-list (optional) |
| FR-SET-011 | Data and backups | Backup schedule and retention (default daily, 30 days), export all data (ZIP of CSV + media index), audit log retention (default 2 years), data deletion request handling, maintenance mode on/off with message |
| FR-SET-012 | SEO and AEO | Title and meta description patterns, default share image, allow/block AI crawlers (GPTBot, ClaudeBot, PerplexityBot, Google-Extended), llms.txt on/off, Google Search Console verification, analytics ID (optional) |
| FR-SET-013 | All | Every settings change is written to the audit log with before/after values; each group has "Restore defaults" with confirmation. |
| FR-SET-014 | All | Changes that affect public pages (display, branding, SEO) trigger revalidation of affected pages. |
| FR-SET-015 | Dashboard | The Super Admin landing page `/admin` (FR-AUTH-008) shows: system health (DB, Redis, worker, last backup), failed emails and bounces, pending approvals count, member totals by status, recent audit events, and links to every settings group. The Super Admin can also open the LT panel. |

## Business rules

- Only Super Admin can access `/admin/settings` (except FR-SET-009 home-page editing, which is a permission, not settings access).
- Settings are typed and validated (Zod schema per group); invalid values are rejected with field errors.
- Settings are cached and invalidated on change.

## Key screens

`/admin/settings/[group]`: left list of groups, right panel of rows with label, helper text and control (design.md).

## Data touched

`settings` (key, group, JSON value, updated_by, updated_at), `audit_logs`, `email_templates`

## Edge cases

- Turning badges off while members have "hide my badges" set → site-wide off wins; members' choices are kept for when badges are turned back on.
- Lowering the gallery limit below what members already have → existing photos stay; members can't add more until under the limit.
- Maintenance mode → public pages show the maintenance message with HTTP 503 + `Retry-After`; Super Admin can still log in.
