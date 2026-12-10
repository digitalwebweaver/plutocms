# Phase 4 — Enquiries and Notifications

## 4A — Enquiry form and inbox

**Goal:** Visitors send enquiries from member pages; members manage them in the app.

**Deliverables:** `EnquiryForm` island (honeypot + minimum fill time, privacy notice, service prefill; no third-party CAPTCHA); `enquiries` service with rate limit and duplicate check; `/app/enquiries` (list, detail, status new/contacted/converted); Home "new enquiries" count; enquiry form hidden for suspended/deactivated members.

**Implements:** FR-NOTIF-001, FR-NOTIF-003, FR-APP-014, NFR-COMP-003.

**Key technical decisions:** visitor IP stored only as a salted hash for rate limiting.

**Acceptance criteria:**
- Valid submission → 201, confirmation shown, row in `enquiries` linked to the member.
- 6th submission from one IP within an hour → 429.
- Same phone to same member within 10 minutes → saved once.
- Honeypot filled → silently dropped (no row).
- Member sees the enquiry in `/app/enquiries`; another member → 403 on its detail.
- **Smoke:** `pnpm test:smoke` passes including submit → appears in inbox.

## 4B — Email infrastructure and enquiry emails

**Goal:** Reliable, branded emails with logging and suppression.

**Deliverables:** `notifications` service (`send(type, recipient, data)` → checks suppression → enqueues); React Email templates (enquiry, plus shared layout); `email` queue processor with retries; `notification_log`; SES webhook `/api/webhooks/ses` (bounce/complaint, signature verified); SPF/DKIM/DMARC records documented for the domain.

**Implements:** FR-NOTIF-002, FR-NOTIF-006, FR-NOTIF-009, FR-NOTIF-010, FR-NOTIF-011.

**Key technical decisions:** suppression decided centrally in `notifications.send` so no feature can bypass it.

**Acceptance criteria:**
- Enquiry → email in Mailpit within 10 s containing name, phone, message, page URL, IST time, Reply and WhatsApp buttons; plain-text part present.
- Member status `suspended` → no email queued; `notification_log` row with status `suppressed`.
- SMTP down → 3 retries with backoff, final status `failed` and visible in the log.
- Simulated SES bounce webhook → log status `bounced`, member flagged "email not reachable".
- **Smoke:** `pnpm test:smoke` passes with worker running.

## 4C — Expiry reminders and grace period

**Goal:** Automatic expiry emails to member and LT.

**Deliverables:** extend `membership.daily` job: reminders at configured days (30/7/0), once per period (dedupe key `member:period:day`), LT copy, urgent styling for 7-day; grace-period handling and optional auto-hide; templates expiry-30, expiry-7, expiry-0.

**Implements:** FR-MSHIP-008, FR-MSHIP-009, FR-NOTIF-004.

**Key technical decisions:** reminder schedule computed from current `expires_on` every run, so changing dates re-plans reminders automatically.

**Acceptance criteria:**
- Fixed clock at expiry − 30 → one email to member + one to LT recipients; second run same day → none.
- Expiry changed after the 30-day email → next reminders follow the new date.
- Suspended member → no reminders (`suppressed`).
- Grace 15 days + auto-hide on → day 16 page returns 410; auto-hide off → page stays live.
- **Smoke:** `pnpm test:smoke` passes; job run via `pnpm job:run membership.daily` completes without errors.

## 4D — Push, notification emails and announcements

**Goal:** Members hear about approvals, LT edits, status changes and announcements.

**Deliverables:** web push (VAPID, `push_subscriptions`, permission prompt in app); emails + push for approval results, LT edits, status changes; `/lt/announcements` (compose, choose in-app/push/email, send to all active members); in-app notifications list; member email preferences (announcements opt-out only).

**Implements:** FR-APP-016, FR-NOTIF-007, FR-NOTIF-013, FR-LT-002 (member notice), FR-LT-005.

**Key technical decisions:** announcements fan out through the queue in batches of 50.

**Acceptance criteria:**
- LT approves a slug → member gets email + push (push verified with a test subscription).
- LT edits a member → member gets "Your page was updated by <LT role>" email.
- Announcement with email channel → one email per active member; suspended members excluded.
- Member turns off announcement emails → excluded next time; enquiry emails still arrive.
- **Smoke:** `pnpm test:smoke` passes.

## Phase 4 Exit Checklist

- [x] 4A–4D acceptance criteria met
- [x] Smoke tests passed and recorded for every sub-phase
- [x] Suppression verified for suspended and deactivated members across all email types (enquiry, expiry, status, announcements: tests in `tests/integration/{notifications,reminders,events}.test.ts`)
- [x] dev/ files updated
