# 14 — User Roles and Permissions

## Roles

| Role | Who | Scope |
|---|---|---|
| Super Admin | Digital Web Weaver (platform owner) | Everything: settings, themes, domain, SEO defaults, backups, audit logs, LT assignment |
| President | Chapter President (LT, current term) | All members, chapter home page, approvals, LT term assignment, audit log + export |
| Vice President | LT, current term | All members, approvals, membership dates and status |
| Secretary | LT, current term | All members, onboarding, invites, announcements, events |
| Treasurer | LT, current term | All members, membership status, registration/expiry dates, renewals |
| Member | Each chapter member | Own profile, own enquiries, own insights, own membership dates (read-only) |
| Public visitor | Anyone, not logged in | Read published pages; submit enquiry and visit/join forms |

Chapter team roles (Visitor Host, Social Media, etc., file 09) are **badges, not permissions** (FR-TEAM-011).

## Role rules

| ID | Rule |
|---|---|
| ROLE-001 | Permissions attach to roles, not people. LT roles come from an active `lt_terms` row (role, user, start, end). |
| ROLE-002 | LT access ends automatically at the term's end date unless renewed; the user remains a Member. |
| ROLE-003 | All four LT roles have full edit access to every member profile (assumed; Q1). |
| ROLE-004 | Only President and Super Admin can create or end LT terms. |
| ROLE-005 | Every LT edit to a member page is logged and the member is notified (FR-LT-002). |
| ROLE-006 | Authorisation is checked server-side for every action via `requirePermission(user, permission, resource)`. |
| ROLE-007 | After login, users go to their role dashboard (FR-AUTH-008). |
| ROLE-008 | An LT member cannot approve their own requests (FR-LT-001 business rule). |

## Permission matrix

Legend: ✓ allowed · ✗ not allowed · Own = only their own record · RO = read-only

| Permission | Super Admin | President | VP | Secretary | Treasurer | Member | Public |
|---|---|---|---|---|---|---|---|
| View published member pages | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Edit own profile / page | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✗ |
| Edit any member profile | ✓ | ✓ | ✓ | ✓ | ✓ | ✗ | ✗ |
| Create / invite / import members | ✓ | ✓ | ✓ | ✓ | ✓ | ✗ | ✗ |
| Change member status (suspend, deactivate, reactivate) | ✓ | ✓ | ✓ | ✓ | ✓ | ✗ | ✗ |
| Reset member password (send link) | ✓ | ✓ | ✓ | ✓ | ✓ | ✗ | ✗ |
| Approve slugs / first publish / testimonials | ✓ | ✓ | ✓ | ✓ | ✓ | ✗ | ✗ |
| Manage membership dates and renewals | ✓ | ✓ | ✓ | ✓ | ✓ | ✗ | ✗ |
| View membership dates | ✓ | ✓ | ✓ | ✓ | ✓ | Own (RO) | ✗ |
| Manage chapter teams and assignments | ✓ | ✓ | ✓ | ✓ | ✓ | ✗ | ✗ |
| Edit chapter home page | ✓ | ✓ | Per setting | Per setting | Per setting | ✗ | ✗ |
| Visitor / join enquiries | ✓ | ✓ | ✓ | ✓ | ✓ | ✗ | Submit |
| Member enquiries | ✓ | ✓ | ✓ | ✓ | ✓ | Own | Submit |
| Send announcements | ✓ | ✓ | ✓ | ✓ | ✓ | ✗ | ✗ |
| Chapter analytics | ✓ | ✓ | ✓ | ✓ | ✓ | Own insights | ✗ |
| Create / end LT terms | ✓ | ✓ | ✗ | ✗ | ✗ | ✗ | ✗ |
| View audit log | ✓ | ✓ | RO | RO | RO | Own activity | ✗ |
| Export audit log / member data | ✓ | ✓ | ✗ | ✗ | ✗ | Own data | ✗ |
| Site settings, themes, domain, SEO defaults | ✓ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ |
| Backups, maintenance mode, data deletion | ✓ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ |

## Permission keys (implementation)

`profile.edit.own`, `profile.edit.any`, `member.create`, `member.import`, `member.status`, `member.password_reset`, `approval.act`, `membership.manage`, `membership.view.own`, `team.manage`, `chapter_home.edit`, `enquiry.visitor.manage`, `enquiry.member.own`, `enquiry.member.any`, `announcement.send`, `analytics.chapter`, `analytics.own`, `lt_term.manage`, `audit.view`, `audit.view.own`, `audit.export`, `data.export.any`, `data.export.own`, `settings.manage`, `system.backup`, `system.maintenance`.

## Open questions / to clarify

- Q1: confirm all four LT roles get full member-edit access (vs. only three).
- Should Treasurer-specific fee records exist? Not specified beyond renewal notes.
