import { expect, test } from '@playwright/test';
import { FIXTURE_PASSWORD } from '../fixtures/users';
import { freshMember, logIn, sql } from './helpers';

/** 7A smoke: privacy notice, consent gate for older members, "Your data" download and deletion request. */

test('privacy notice is public and linked from the footer @smoke', async ({ page }) => {
  await page.goto('/');
  await page
    .getByRole('contentinfo')
    .getByRole('link', { name: /privacy/i })
    .first()
    .click();
  await expect(page).toHaveURL('/privacy');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
});

test('a member without consent must agree before using the app @smoke', async ({ page, baseURL }) => {
  const email = await freshMember(page, baseURL ?? '', 'consent', FIXTURE_PASSWORD);
  await sql('UPDATE users SET consent_at = NULL WHERE email = ?', [email]);
  await page.goto('/app/profile');
  await expect(page).toHaveURL(/\/consent$/);
  await page.getByRole('button', { name: 'Agree and continue' }).click();
  await expect(page.getByText(/agree/i).first()).toBeVisible(); // unticked → stays, with an error
  await page.getByLabel('I have read the privacy notice and agree to it').check();
  await page.getByRole('button', { name: 'Agree and continue' }).click();
  await page.waitForURL((u) => u.pathname === '/app');
});

test('member downloads their data and asks for deletion @smoke', async ({ page }) => {
  await logIn(page, 'member.published@test.local', FIXTURE_PASSWORD);
  await page.goto('/app/profile');
  await page.getByRole('link', { name: /Your data/ }).click();
  await expect(page).toHaveURL('/app/profile/data');

  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('link', { name: 'Download (JSON)' }).click(),
  ]);
  const body = JSON.parse(
    await (await download.createReadStream()).toArray().then((c) => Buffer.concat(c).toString()),
  );
  expect(body.account.email).toBe('member.published@test.local');

  await page.getByRole('button', { name: 'Ask to delete my data' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Send request' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Request sent' })).toBeVisible();
});
