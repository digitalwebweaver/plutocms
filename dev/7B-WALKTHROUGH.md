# 7B owner walkthrough

**Test site:** http://localhost:3006 on the PC. On a phone on the same Wi-Fi, use http://192.168.1.106:3006.
**Password for every account:** `Pluto-Test-2026!`
**Emails** (invites, resets, enquiries, alerts) arrive in the local inbox: http://localhost:8025.
**Authenticator key** for admin@, president@, vp@ and treasurer@: `JRLEEUDMOV2G6VDFON2FI33UOBJWKY3SMV2EWZLZGIYDENSYLFNA`. Without the app, use one of the recovery codes `TEST0-CODE0` … `TEST9-CODE9` (each works once).

Tick each box when it works. For anything that looks wrong, note the screen, what you did, and a screenshot if you can.

## 1. Visitor (not logged in), on the PC and the phone
- [ ] Home page: slider, "How the chapter works", members, leadership, events, plan-a-visit
- [ ] Members list: search, filter by category, open a member
- [ ] Member page: call, WhatsApp, save contact, directions, share, photos, FAQ
- [ ] Send an enquiry from a member page → it appears in that member's app and in the inbox (localhost:8025)
- [ ] Plan a visit / Join request → it reaches the LT (Visitors)
- [ ] About, Leadership, Events, Gallery, Contact, Privacy notice

## 2. Member: `member.published@test.local` (or mobile 98240 12345)
- [ ] Log in; home shows page status and enquiries
- [ ] My Page: edit sections, add photos, reorder, preview, publish
- [ ] Enquiries: open, mark handled, reply by WhatsApp or call
- [ ] Insights: visits and taps
- [ ] Share: link, QR code (PNG/SVG), share images
- [ ] Profile: change page address (needs LT approval), notifications, security (password, 2FA, devices), activity, Your data (download, ask to delete)
- [ ] On the phone: install the app ("Add to Home screen"; needs HTTPS, so full install is checked live in Phase 8)

## 3. New member (invite flow)
- [ ] As LT: add a member and send the invite
- [ ] Open the invite email in localhost:8025, set a password, tick the privacy box, land in the app

## 4. Leadership Team: `president@test.local` (2FA)
- [ ] LT home: counts and recent activity
- [ ] Members: search, open a member, edit details, edit their page, put on hold / suspend / reactivate, send a password reset
- [ ] Approvals: approve and reject a page and an address change
- [ ] Membership: renew a member; expiry dates
- [ ] Visitors: handle a visit request
- [ ] Announcements: send one; members see it in the app and by email
- [ ] Chapter home: edit a home block, check the home page
- [ ] Teams and LT terms, categories, analytics, audit log (CSV export)
- [ ] `secretary@test.local`: is sent to set up 2FA first

## 5. Super Admin: `admin@test.local` (2FA)
- [ ] Dashboard: system health, last backup, totals
- [ ] Settings: change a value, save, restore defaults
- [ ] Email templates: edit, preview, send a test, restore
- [ ] Maintenance mode on → public site shows "back soon"; off again
- [ ] Export all data (ZIP)
- [ ] Delete a member's data (type the name to confirm)

## Result
- [ ] No high-severity problems left open
- [ ] Owner sign-off: development complete
