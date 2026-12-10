import { defineConfig, devices } from '@playwright/test';

/**
 * Two modes:
 *  - default (`pnpm test:e2e`, `pnpm test:smoke`): production build on :3100 (avoids other apps on :3000)
 *  - DESIGN=1 (`pnpm test:design`): dev server on :3101 for the dev-only /dev/design gallery
 * BASE_URL points either mode at an already-running server (e.g. staging) instead.
 */
const design = !!process.env.DESIGN;
// The smoke run creates members: only against the throwaway <db>_smoke database (pnpm test:smoke sets it).
if (!design && !process.env.BASE_URL && !process.env.DATABASE_URL?.endsWith('_smoke'))
  throw new Error('Run the smoke tests with `pnpm test:smoke` (it builds and uses the smoke database).');
const port = design ? 3101 : 3100;
const baseURL = process.env.BASE_URL ?? `http://localhost:${port}`;
// Each run gets its own client address, so per-IP login limits don't carry over between runs.
/** Specs that change chapter-wide settings: own project, after the others. */
const SERIAL = /smoke[\\/]settings\.spec\.ts$/;
const runIp = `10.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}.1`;

export default defineConfig({
  testDir: 'tests',
  testMatch: design ? ['design/**/*.spec.ts'] : ['smoke/**/*.spec.ts', 'e2e/**/*.spec.ts'],
  globalSetup: design ? './tests/design/warmup.ts' : undefined,
  timeout: design ? 60_000 : 30_000,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  // Argon2 logins and a production server share one PC: 4 workers keep steps under the 30 s test timeout.
  workers: process.env.CI ? undefined : 4,
  reporter: process.env.CI ? 'github' : 'list',
  use: { baseURL, trace: 'retain-on-failure', extraHTTPHeaders: { 'x-forwarded-for': runIp } },
  projects: design
    ? [{ name: 'design', use: { ...devices['Desktop Chrome'] } }]
    : [
        {
          name: 'mobile',
          testIgnore: SERIAL,
          use: {
            ...devices['Desktop Chrome'],
            viewport: { width: 390, height: 844 },
            isMobile: true,
            hasTouch: true,
          },
        },
        {
          name: 'desktop',
          testIgnore: SERIAL,
          use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } },
        },
        // Chapter-wide settings (badges off, maintenance mode) would break specs running beside them:
        // scripts/smoke.sh runs this project on its own, after the others.
        {
          name: 'settings',
          testMatch: SERIAL,
          use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } },
        },
      ],
  webServer: process.env.BASE_URL
    ? undefined
    : [
        {
          command: design ? `pnpm exec next dev -p ${port}` : `pnpm start -p ${port}`,
          url: baseURL,
          reuseExistingServer: false,
          // Auth checks the request origin against BETTER_AUTH_URL, so match the test server's port.
          env: { BETTER_AUTH_URL: baseURL },
          timeout: 180_000,
        },
        // Background jobs (bulk import). Queues are prefixed per database, so it only takes this run's jobs.
        ...(design
          ? []
          : [
              {
                command:
                  'pnpm exec tsx --tsconfig tsconfig.scripts.json --env-file-if-exists=.env.local src/worker.ts',
                wait: { stdout: /\[worker\] ready/ },
                env: { BETTER_AUTH_URL: baseURL },
                timeout: 60_000,
              },
            ]),
      ],
});
