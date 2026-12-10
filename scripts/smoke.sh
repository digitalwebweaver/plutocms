#!/usr/bin/env bash
# Smoke test (plan/08-testing.md): import check, build, boot, key routes, @smoke specs.
# Usage: pnpm test:smoke            → fresh smoke database, build, boot locally
#        BASE_URL=https://staging.<domain> pnpm test:smoke → checks a deployed server (no build)
set -euo pipefail
# Own build folder: `pnpm dev` writes into .next, which would break this build mid-run.
export NEXT_DIST_DIR=.next-smoke
if [ -z "${BASE_URL:-}" ]; then
  pnpm -s check:imports   # services/scripts importable outside Next.js (seconds)
  # Own database (<db>_smoke), recreated and seeded each run, so test data never lands in the dev DB.
  DATABASE_URL="$(pnpm -s exec tsx --tsconfig tsconfig.scripts.json --env-file-if-exists=.env.local scripts/smoke-db.ts | tail -1)"
  export DATABASE_URL
  echo "Smoke database: ${DATABASE_URL##*/}"
  # The data cache (cached member pages) outlives builds; the smoke database is new every run.
  rm -rf .next-smoke/cache/fetch-cache
  # ...and again afterwards, so a later `pnpm start` on the dev database never serves smoke data.
  trap 'rm -rf .next-smoke/cache/fetch-cache' EXIT
  pnpm build
fi
# Settings specs change chapter-wide settings: a second pass, alone, after everything else.
status=0
pnpm exec playwright test --grep @smoke --project=mobile --project=desktop --pass-with-no-tests "$@" || status=$?
pnpm exec playwright test --grep @smoke --project=settings --pass-with-no-tests "$@" || status=$?
exit $status
