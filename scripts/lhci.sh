#!/usr/bin/env bash
# Lighthouse budgets (6D): production build in its own folder (.next-lhci), served on :3102 against the dev
# database (real pages and photos), then `lhci autorun`. `pnpm lhci --no-build` reuses the last build.
set -euo pipefail
# LHCI_DIST=<folder> with --no-build audits an existing build.
export NEXT_DIST_DIR=${LHCI_DIST:-.next-lhci}
export BETTER_AUTH_URL=http://localhost:3102
# The installed Google Chrome (as PageSpeed Insights uses). Playwright's test Chromium renders far slower here
# and reports seconds of phantom blocking time; lhci finds Chrome by itself unless CHROME_PATH is set.
if [ "${1:-}" != "--no-build" ]; then pnpm build; fi
pnpm exec next start -p 3102 > .lighthouseci-server.log 2>&1 &
server=$!
trap 'kill $server 2>/dev/null || true' EXIT
for _ in $(seq 1 60); do curl -s -o /dev/null http://localhost:3102/ && break; sleep 2; done
# Warm the data cache so the first audited load isn't a cold database read.
for p in / /members "${LHCI_MEMBER:-/cherish-events-by-meghna}"; do curl -s -o /dev/null "http://localhost:3102$p"; done
pnpm exec lhci autorun --config=lighthouserc.cjs
