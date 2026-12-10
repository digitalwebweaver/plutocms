# 02 — Member Management and Onboarding

## Purpose

Let the LT create, onboard and manage member accounts and records, so every member gets a login and a page.

## User stories

- As the Secretary, I add a new member with name, business, category, email and mobile, and send them an invite.
- As the LT, I bulk-import the chapter roster from a CSV or Excel file.
- As the LT, I deactivate a member who has left, so their page is hidden without being deleted.
- As the LT, I preview a member's page exactly as they would see it, without logging in as them.

## Functional requirements

| ID | Requirement |
|---|---|
| FR-MEM-001 | LT and Super Admin can create a member: full name, business name, business category, email, mobile, city, registration date (FR-MSHIP-001). |
| FR-MEM-002 | Creating a member creates the user account (status `invited`), the member record and an empty draft profile, and optionally sends the invite (FR-AUTH-004). |
| FR-MEM-003 | Bulk import from CSV or XLSX with a downloadable template; a preview step shows row-level validation errors (missing fields, duplicate emails, invalid dates) before anything is saved; valid rows import, invalid rows are reported. |
| FR-MEM-004 | Member list for LT: search by name/business/category, filter by status and membership status, sort by name, registration date, expiry date, profile completeness. |
| FR-MEM-005 | Member statuses: `active`, `on_hold`, `suspended`, `deactivated` (no alumni status: owner decision 2026-12-08). A member who leaves is `deactivated`. Status changes are logged and the member is notified by email (except to suspended/deactivated, FR-NOTIF-006). |
| FR-MEM-006 | When a member is `suspended` or `deactivated`, their public page is hidden and returns a polite "This member is no longer listed" page (HTTP 410), their slug is reserved and not reassigned, and the enquiry form is unavailable. |
| FR-MEM-007 | Reactivating a member restores the page with its last published version. |
| FR-MEM-008 | "Preview as member" shows the member's dashboard and page read-only; no actions can be taken in preview mode. |
| FR-MEM-009 | LT can reset a member's password (sends a reset link; LT never sees or sets passwords). |
| FR-MEM-010 | Business categories come from a managed list (Super Admin/LT can add, rename, merge); used for the directory (FR-CHAP-004). |
| FR-MEM-011 | Members are never hard-deleted from the UI. Super Admin can perform a data deletion request (FR-SET-011, NFR-COMP-002) which anonymises personal data. |

## Business rules

- Email is unique per chapter. Mobile is unique if provided.
- LT edits to a member's profile follow FR-LT-002 (logged + member notified).
- A member must have at least: name, business name, category, one contact method before their page can be published.

## Key screens and flows

- `/lt/members` (list), `/lt/members/new`, `/lt/members/import`, `/lt/members/[id]` (overview tabs: Profile, Membership, Teams, Activity), `/lt/members/[id]/preview`

## Data touched

`users`, `members`, `profiles`, `categories`, `invites`, `audit_logs`

## Edge cases

- Import file with 500+ rows → processed as a background job with progress shown.
- Import row with an email that already exists → flagged as duplicate, not overwritten.
- Member deactivated while they have unread enquiries → enquiries remain visible to LT; member sees them again if reactivated.

## Open questions / to clarify

- Q6 ✅ answered 2026-12-08: when a member leaves, their page is hidden (410) and all data is kept; if they rejoin, the LT reactivates them and everything comes back (FR-MEM-007). No alumni page.
- Difference between `on_hold` and `suspended` in practice: assumed `on_hold` keeps the page live (e.g. during grace period) while `suspended` hides it.
