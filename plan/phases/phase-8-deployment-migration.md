# Phase 8 — Deployment and Migration

**Status: outline.** Development (Phases 0–7) happens entirely on the local machine, with no commits and no servers. This phase is planned in detail once Phase 7 is signed off; the sub-phases below are the agreed shape and the items already known to belong here. Requirements, open questions Q3 (domain) and Q7 (hosting) must be answered before 8A starts.

Everything that needs the internet, a real domain, real email or real servers lives here.

## 8A — Repository and CI

**Goal:** Put the finished codebase under version control and automated checks.

**Deliverables:**
- Review the working tree before the first commit: `.gitignore` (`.env*`, `.data/`, `.tools/`, `test-results/`), no secrets (gitleaks), decide on `.github/modernize/` (D7)
- First commit(s) on `main`, push to a private GitHub repository; `develop` branch for staging
- `.github/workflows/ci.yml`: install → typecheck → lint → unit → integration (MySQL 8 + Redis service containers) → build → smoke → Lighthouse CI → gitleaks → `pnpm audit --prod`
- `Dockerfile` (multi-stage, `output: 'standalone'`, `node .next/standalone/server.js`, static assets copied) and a worker entry (`node dist/worker.js`)

**Acceptance criteria:**
- A pull request shows green checks for every CI step.
- Integration tests pass on MySQL 8 in CI (proves the MariaDB/MySQL compatibility rules in plan/02).
- `docker build` produces an image that boots and serves `/api/health`.

## 8B — Staging and monitoring

**Goal:** A production-shaped staging environment.

**Deliverables:** Coolify on the SSD Nodes VPS (Q7 ✅) with `web`, `worker`, `mysql` (MySQL 8), `redis`; pre-deploy `pnpm db:migrate`; basic-auth + `noindex` + `robots.txt Disallow: /` on staging; Sentry for web and worker with release tags; uptime monitor on `/` and `/api/health`.

**Acceptance criteria:**
- Merging to `develop` deploys to `staging.<domain>`; `GET /api/health` returns 200.
- A thrown test error appears in Sentry with the release tag.
- `BASE_URL=https://staging.<domain> pnpm test:smoke` passes.

## 8C — Production infrastructure and data migration

**Goal:** Live services on the final domain, and local data carried over where wanted.

**Deliverables:**
- Domain (Q3) on Cloudflare: DNS, proxy, WAF, bot rules, cache rules for public paths
- Cloudflare R2 buckets (media, backups) replacing local SeaweedFS; Amazon SES (ap-south-1) with SPF, DKIM, DMARC replacing Mailpit; production secrets in Coolify
- Data migration plan: which local data moves (settings, chapter content, categories, teams) and which starts fresh (test accounts); MariaDB → MySQL 8 dump/import or re-seed + roster import (2B)
- Production backups to R2 and a restore test on production infrastructure
- **Speed and load (added 2026-12-10, owner):**
  - Build the Docker image on GitHub Actions; the VPS only pulls it, so a deploy never takes memory from the live site. VPS at least 2 vCPU / 4 GB.
  - Brotli/HTTP2 at the reverse proxy.
  - A 60-second micro-cache for logged-out public HTML at the proxy (Caddy/Nginx). The app sends `no-store`, because public pages read the host per request; making them static would need a database at build time (D98).
  - A CDN for `/_next/static` and images: Bunny CDN, or Cloudflare for assets only.
  - Load test on staging (k6 or autocannon): about 100 concurrent visitors on member pages plus member logins; p95 under 1 s with no errors.
  - PageSpeed Insights ≥ 90 on home and member pages (D92).
- Live-only checks moved here from earlier phases: Google Rich Results Test on a live member page (6B), WebPageTest from Mumbai on 4G and `cf-cache-status: HIT` (6D), Search Console verification and sitemap submission, PWA install on Android Chrome and iOS Safari (3A, needs HTTPS)

**Acceptance criteria:** to be written when this phase is planned in detail.

### Email setup (from 4B)

Sending domain: the chapter domain (e.g. `lvbpluto.com`), SES region ap-south-1, `MAIL_FROM` like `LVB Pluto <no-reply@lvbpluto.com>`.

| Record | Name | Value | Why |
|---|---|---|---|
| SPF (TXT) | `@` (or the MAIL FROM subdomain, e.g. `mail`) | `v=spf1 include:amazonses.com ~all` (merge with any existing SPF; only one SPF record per name) | Lets SES send for the domain |
| DKIM (3 × CNAME) | `<token>._domainkey` | `<token>.dkim.amazonses.com` (SES console → Verified identities → Easy DKIM, 2048-bit) | Signs every email |
| Custom MAIL FROM (MX + TXT) | `mail` | MX `10 feedback-smtp.ap-south-1.amazonses.com`; TXT `v=spf1 include:amazonses.com ~all` | SPF alignment for DMARC |
| DMARC (TXT) | `_dmarc` | start `v=DMARC1; p=none; rua=mailto:dmarc@<domain>; fo=1`, move to `p=quarantine` after 2–4 clean weeks | Tells inboxes to trust aligned mail |

Then: request SES production access (out of the sandbox); create an SNS topic for SES Bounce + Complaint (+ Delivery) notifications with an HTTPS subscription to `https://<domain>/api/webhooks/ses` (the app confirms the subscription itself); set `SES_SNS_TOPIC_ARN` so only that topic is accepted. Test: send to `bounce@simulator.amazonses.com` and `complaint@simulator.amazonses.com` → the log shows bounced and the test account is flagged.

## 8D — Pilot with 5 members

Real members onboard and publish on their own phones on production (was 7B). Enquiries arrive in real inboxes; issues fixed or moved to "revisit later" with owner agreement.

## 8E — Production rollout

Full roster imported and invited in batches through the queue (protects SES reputation); LT trained; launch announcement; no unresolved Sentry errors in the first 48 hours (was 7C).

## Phase 8 Exit Checklist

- [ ] 8A–8E acceptance criteria met
- [ ] `BASE_URL=https://<domain> pnpm test:smoke` passes on production
- [ ] Restore test on production infrastructure documented
- [ ] Owner sign-off on launch
- [ ] dev/ files updated
