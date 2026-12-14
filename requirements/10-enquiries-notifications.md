# 10 — Enquiries and Email Notifications

## Purpose

Turn member pages into lead sources: visitors send enquiries, members get them by email and in the app. The system also emails membership expiry reminders and security notices. Nothing is sent to disabled or suspended members.

## User stories

- As a visitor, I send an enquiry from a member's page in a few seconds.
- As a member, I get an email with the enquirer's details and can reply or WhatsApp them directly.
- As a member, I get emailed before my membership expires.
- As the LT, I see failed email deliveries.

## Functional requirements

| ID | Requirement |
|---|---|
| FR-NOTIF-001 | Enquiry form on member pages: name (required), phone (required), email (optional), message (required, max 1000 chars), optional service; honeypot field (no third-party CAPTCHA, FR-AUTH-013); rate limit 5 per IP per hour. |
| FR-NOTIF-002 | On submit, the enquiry is saved, the visitor sees a confirmation, and an email is queued to the member containing: enquirer name, phone, email, message, service, source page, date/time (IST), and Reply-by-email and WhatsApp buttons. |
| FR-NOTIF-003 | Every enquiry is stored in the member's app inbox (FR-APP-014) regardless of email delivery. |
| FR-NOTIF-004 | Membership expiry emails (FR-MSHIP-008) to the member and the LT at 30, 7 and 0 days; the 7-day email is marked urgent. Each email states expiry date, days left and who to contact to renew. |
| FR-NOTIF-005 | Visitor/join enquiries from the chapter site email the LT (or the configured recipients, FR-SET-006). |
| FR-NOTIF-006 | Suppression: members with status `suspended` or `deactivated` receive no enquiry, expiry, announcement or status emails; their page and enquiry form are hidden (FR-MEM-006). Security emails to the account itself are also suppressed since login is blocked. |
| FR-NOTIF-007 | Notification emails for: approval results, LT edits to a profile, member status changes, announcements (when the LT chooses email). |
| FR-NOTIF-008 | Security emails: invite, password reset, emailed login or 2FA code, new-device login alert, 2FA changes (magic-link login removed, D81; email-code login restored, D100). These cannot be turned off by the user. |
| FR-NOTIF-009 | Every email is logged in `notification_log` (type, recipient, status queued/sent/delivered/bounced/failed, provider message ID, timestamps); SES bounce/complaint webhooks update the status; LT sees failures in the dashboard. |
| FR-NOTIF-010 | Emails are sent asynchronously via a BullMQ queue with retries (3 attempts, exponential backoff). |
| FR-NOTIF-011 | Emails are built with React Email, branded per design.md, plain-text alternative included, sent from the chapter domain with SPF, DKIM and DMARC configured. |
| FR-NOTIF-012 | Templates are editable by Super Admin (subject and body copy with placeholders), with preview and "send test" (FR-SET-006). |
| FR-NOTIF-013 | Members can turn off non-essential email types (announcements) but not enquiry, expiry or security emails. |

## Business rules

- Enquiry emails go to the member's notification email (defaults to login email).
- Duplicate enquiry (same phone + same member within 10 minutes) → saved once.

## Key screens

Enquiry form (public page), `/app/enquiries`, `/lt/visitors`, notification log in `/lt` dashboard and `/admin/settings/notifications`.

## Data touched

`enquiries`, `notification_log`, `email_templates`, `members`, `users`, `push_subscriptions`

## Edge cases

- SES quota or outage → queued emails retry; after final failure, logged as failed and shown to LT.
- Member email bounces permanently → member flagged "email not reachable" on LT list.

## Open questions / to clarify

- WhatsApp alerts via WhatsApp Business API: out of scope for now (revisit later).
- SES vs Resend: assumed Amazon SES.
