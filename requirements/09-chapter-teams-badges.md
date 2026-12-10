# 09 — Chapter Teams and Role Badges

## Purpose

Give public credibility to members who serve the chapter. Beyond the LT, a chapter of about 30 members runs teams (Visitor Host, Social Media, Chapter Growth and others), each with a lead and several members. Every role shows as a badge on the member's page. Badges give recognition only, not system access.

## User stories

- As the LT, I create the Visitor Host team for this term, name a lead and add four members.
- As a Visitor Host lead, my page shows "Visitor Host Lead · Jan–Jun 2027".
- As a visitor, I see the chapter's teams on the home page and click through to each member.
- As a long-serving member, my page lists the roles I held in past terms.

## Functional requirements

| ID | Requirement |
|---|---|
| FR-TEAM-001 | LT and Super Admin can create, rename, reorder and archive teams. Default teams: Leadership Team, Visitor Host, Social Media, Chapter Growth, Mentor, Education, Events, Attendance and Roster. |
| FR-TEAM-002 | Each assignment has: member, team, position (`lead` or `member`), display title (e.g. "Visitor Host Lead", "Chapter Growth Coordinator"), term start date, term end date. |
| FR-TEAM-003 | A member can hold assignments in more than one team at the same time. |
| FR-TEAM-004 | Current assignments appear as badges on the member's public page hero (FR-SITE-014), e.g. "Visitor Host Lead · Jan–Jun 2027". Lead badges use the lead style (design.md `RoleBadge`). |
| FR-TEAM-005 | A "Chapter service" section lists current and past roles with their terms. |
| FR-TEAM-006 | The chapter home page has a "Chapter teams" block listing every active team with its lead and members, each linked to their page (FR-CHAP-001). |
| FR-TEAM-007 | When a term ends, the assignment moves from current to past automatically (daily job). |
| FR-TEAM-008 | "Roll over to next term" copies all current assignments to a new term in one action; the LT then edits only the changes. |
| FR-TEAM-009 | Current roles are included in the member's structured data as their role in the chapter organisation (FR-SEO-005). |
| FR-TEAM-010 | Badges and chapter service history obey the display settings: Super Admin can turn badges and history off site-wide, and can allow members to hide their own badges (FR-SET-003). |
| FR-TEAM-011 | Team assignments grant no permissions; visitor enquiries stay with the LT (decision). |

## Business rules

- LT badges (President, VP, Secretary, Treasurer) derive from LT terms (file 14) and display through the same badge system.
- Term end must be after term start.

## Key screens

`/lt/teams` (teams list, assignments per term, roll-over), member page hero and Chapter service section, chapter home "Chapter teams" block.

## Data touched

`chapter_teams`, `team_assignments`, `lt_terms`, `members`

## Edge cases

- Member deactivated while holding a role → badge hidden with the page; assignment kept in history.
- Team archived → its past assignments still show in members' history.
