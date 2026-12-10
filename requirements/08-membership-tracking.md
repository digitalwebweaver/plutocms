# 08 — Membership Tracking

## Purpose

Track each member's registration date and membership expiry date so the LT can manage renewals. These dates are never public.

## User stories

- As the Treasurer, I see who expires in the next 30, 60 and 90 days.
- As the LT, I renew a member by entering the new expiry date, and the old period is kept in history.
- As a member, I see my own registration date, expiry date and days left in my app.
- As a member, I get an email 30 days and 7 days before my membership expires, and on the day.

## Functional requirements

| ID | Requirement |
|---|---|
| FR-MSHIP-001 | Each member record has `registered_on` (date the member joined the chapter) and `expires_on` (end of current membership). |
| FR-MSHIP-002 | Only LT roles and Super Admin can create or change these dates. |
| FR-MSHIP-003 | Derived values: days left (`expires_on − today` in Asia/Kolkata), and membership status: `active` (> 30 days), `expiring_soon` (≤ 30 days), `expired` (past expiry, within grace), `on_hold`. Thresholds follow settings (FR-SET-004). |
| FR-MSHIP-004 | Registration date, expiry date, days left, renewal history and membership status never appear on the public page, in its HTML, structured data, API responses for public routes, or the directory. ("Member since <year>" may appear if enabled, FR-SITE-015.) |
| FR-MSHIP-005 | LT list view sortable by expiry date with filters: expiring in 30 / 60 / 90 days, expired, all. |
| FR-MSHIP-006 | The member's own app shows their own registration date, expiry date, days left and status, with a renewal prompt ("Contact the LT to renew") when within 30 days. Members cannot see other members' dates. Visibility controlled by FR-SET-004 (default on). |
| FR-MSHIP-007 | Renewal: LT enters a new expiry date (and optional note); the previous period is saved to renewal history with renewed-by and timestamp. |
| FR-MSHIP-008 | Reminder emails to the member and to the LT at 30 days, 7 days and 0 days before expiry (days configurable, FR-SET-004), sent by a daily job; each reminder is sent at most once per period (FR-NOTIF-004). |
| FR-MSHIP-009 | Expiry does not take the page down automatically. After the grace period (FR-SET-004, assumed default 15 days), if "auto-hide after grace" is on, the page is hidden; otherwise the LT chooses on hold or keep live (or deactivates a member who has left). |
| FR-MSHIP-010 | Every change to membership dates or status is recorded in the audit log (FR-LT-010). |

## Business rules

- `expires_on` must be after `registered_on`.
- Renewal sets a new `expires_on` later than the current one; back-dating requires Super Admin.
- Reminder emails are not sent to suspended or deactivated members (FR-NOTIF-006).

## Key screens

`/lt/membership` (list + filters), `/lt/members/[id]` Membership tab (dates, status, renewal history, Renew button), member `/app` Home membership card.

## Data touched

`members.registered_on`, `members.expires_on`, `members.membership_status`, `membership_renewals`, `notification_log`, `audit_logs`

## Edge cases

- Member imported without an expiry date → flagged "Expiry not set" in LT list; no reminders sent.
- Expiry date changed after a 30-day reminder was sent → reminder schedule recalculated for the new date.
- Reminder day falls when the email service is down → job retries with backoff; failure visible in notification log (FR-NOTIF-009).

## Open questions / to clarify

- Q8 (global): grace period default (assumed 15 days).
- Are membership fees recorded here (Treasurer's "fee records" was mentioned in the roles plan)? Not specified further; assumed out of scope except a free-text note on each renewal.
