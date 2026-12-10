import { execFileSync } from 'node:child_process';
import { expect, test } from '@playwright/test';
import { sqlRows, waitForMail } from './helpers';

/**
 * 4C smoke: `pnpm job:run system.membership.daily` completes through the running worker, and the member who
 * expires in 20 days (member.draft fixture) gets the 30-day reminder in Mailpit.
 */
test('daily membership job sends the expiry reminder @smoke', async ({ baseURL }, info) => {
  test.skip(info.project.name !== 'desktop', 'one run is enough: the job is chapter-wide');
  test.slow();
  const since = new Date();
  const out = execFileSync('pnpm', ['-s', 'job:run', 'system.membership.daily'], {
    env: { ...process.env, BETTER_AUTH_URL: baseURL ?? '' },
    shell: true,
    stdio: 'pipe',
    timeout: 60_000,
  }).toString();
  expect(out).toContain('Done:');
  const mail = await waitForMail('member.draft@test.local', since, 'membership expires', 20_000);
  expect(mail.Text).toMatch(/expires in 20 days/);
  const [log] = await sqlRows<{ status: string }>(
    "SELECT status FROM notification_log WHERE to_email = 'member.draft@test.local' AND type = 'expiry_30'",
  );
  expect(['queued', 'sent']).toContain(log?.status);
});
