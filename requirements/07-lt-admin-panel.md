# 07 — LT Admin Panel

## Purpose

The Leadership Team's workspace: approve changes, edit any member, handle visitor enquiries, send announcements, see chapter analytics and the audit trail. It is the same PWA with extra tabs.

## User stories

- As the LT, I review pending slugs, first publishes and testimonials and approve or reject them with a reason.
- As the LT, I edit any member's page, and the member is told what changed.
- As the LT, I see visitor and join enquiries and assign them to an LT member.
- As the President, I see which member pages get the most traffic and enquiries.
- As the LT, I see who changed what and when.

## Functional requirements

| ID | Requirement |
|---|---|
| FR-LT-001 | Approval queue for: new slugs, slug changes, first publish, testimonials. Each item shows a before/after preview; LT approves or rejects with an optional reason; the member is notified by email and push (FR-NOTIF-007). |
| FR-LT-002 | LT can edit any member's profile with the standard editor (FR-APP-017). Every LT edit is logged (who, what, when, before/after) and the member gets an email and in-app notice. |
| FR-LT-003 | Testimonials submitted by members appear publicly only after LT approval. |
| FR-LT-004 | Visitor and join enquiry inbox: list, detail, assign to an LT member, status (new, contacted, visited, joined, closed), notes. |
| FR-LT-005 | Announcements: LT writes a short notice; delivered in-app and by push (and email if chosen) to all active members. |
| FR-LT-006 | Chapter analytics: total page views, enquiries generated, top 10 member pages, profile completeness leaderboard, members with incomplete or unpublished pages. |
| FR-LT-007 | LT dashboard (`/lt`) summarises: pending approvals, members expiring in 30 days (FR-MSHIP-005), new visitor enquiries, recent activity. |
| FR-LT-008 | LT can manage members (file 02), membership dates (file 08) and chapter teams (file 09). |
| FR-LT-009 | LT role assignment for a term (create/end LT terms) is allowed only for President and Super Admin. |
| FR-LT-010 | Audit log viewer: filter by actor, member, action type and date range; shows before/after JSON diff; export CSV (President, Super Admin). VP/Secretary/Treasurer have read-only access; members see only their own activity. |

## Business rules

- Rejected items stay rejected; the member can resubmit.
- An LT member cannot approve their own slug or testimonial; another LT member or Super Admin must.

## Key screens

`/lt`, `/lt/approvals`, `/lt/members`, `/lt/visitors`, `/lt/announcements`, `/lt/analytics`, `/lt/audit`, `/lt/teams`, `/lt/terms`

## Data touched

`approvals`, `audit_logs`, `enquiries`, `announcements`, `page_events`, `members`, `profiles`, `lt_terms`

## Edge cases

- Two LT members act on the same approval → first action wins; second sees "already handled by <name>".
- Member edits a section while an LT edit to that section is pending in the queue → queue item shows the conflict.

## Open questions / to clarify

- Q2 (global): exact list of what needs approval. Assumed: slugs, first publish, testimonials.
