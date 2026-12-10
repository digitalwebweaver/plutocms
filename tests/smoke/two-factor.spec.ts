import { expect, test } from '@playwright/test';
import { totp } from '../fixtures/totp';
import { FIXTURE_PASSWORD, FIXTURE_TOTP_SECRET } from '../fixtures/users';
import { inviteMember, linkIn, submitAndWait, uniqueEmail, waitForMail } from './helpers';

/** 1D smoke: 2FA challenge, forced enrolment for LT, voluntary enrolment end to end, lockout message. */

test('President: password → authenticator step → wrong code refused → right code → /lt @smoke', async ({
  page,
}) => {
  await page.goto('/login');
  await page.getByLabel('Email or mobile number').fill('president@test.local');
  await page.getByLabel('Password', { exact: true }).fill(FIXTURE_PASSWORD);
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page).toHaveURL('/login/2fa');
  await expect(page.getByRole('heading', { name: 'Two-step verification' })).toBeVisible();

  await page.getByLabel('Authenticator code').fill('000000');
  await page.getByRole('button', { name: 'Verify and continue' }).click();
  await expect(page.getByText('That code didn’t work', { exact: false })).toBeVisible();

  await page.getByLabel('Authenticator code').fill(totp(FIXTURE_TOTP_SECRET));
  await page.getByRole('button', { name: 'Verify and continue' }).click();
  await expect(page).toHaveURL('/lt');
});

test('LT without 2FA is sent to setup, and every page keeps sending them there @smoke', async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel('Email or mobile number').fill('secretary@test.local');
  await page.getByLabel('Password', { exact: true }).fill(FIXTURE_PASSWORD);
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page).toHaveURL('/login/2fa/setup');
  await expect(
    page.getByText('Your role can see and change every member’s details', { exact: false }),
  ).toBeVisible();
  for (const path of ['/lt', '/app', '/lt/terms']) {
    await page.goto(path);
    await expect(page).toHaveURL('/login/2fa/setup');
  }
});

test('member turns on 2FA: password → QR → code → recovery codes → next login asks for the code @smoke', async ({
  page,
  baseURL,
}) => {
  test.slow(); // starts the `pnpm user:invite` CLI in a separate process
  const email = uniqueEmail('2fa');
  const since = new Date();
  inviteMember(email, 'Neha Joshi', 'Joshi Studio', baseURL ?? '');
  await page.goto(linkIn((await waitForMail(email, since)).Text, '/invite/'));
  await page.getByLabel('New password').fill(FIXTURE_PASSWORD);
  await page.getByLabel('Confirm password').fill(FIXTURE_PASSWORD);
  await page.getByRole('checkbox', { name: /I agree to the privacy notice/ }).check();
  await page.getByRole('button', { name: 'Set password and continue' }).click();
  await expect(page).toHaveURL('/app');

  await page.goto('/login/2fa/setup');
  await page.getByLabel('Confirm your password').fill(FIXTURE_PASSWORD);
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByRole('img', { name: 'QR code for your authenticator app' })).toBeVisible();
  await page.getByText('Can’t scan? Enter this key').click();
  const key = (await page.locator('details p.font-mono').textContent())?.trim() ?? '';
  const secret = Buffer.from(base32Decode(key)).toString('utf8');
  await expect(page.getByRole('list', { name: 'Recovery codes' }).locator('li')).toHaveCount(10);
  await page.getByLabel('Code from the app').fill(totp(secret));
  await expect(page.getByRole('button', { name: 'Verify and turn on' })).toBeDisabled();
  await page.getByLabel('I’ve saved my recovery codes').check();
  await page.getByRole('button', { name: 'Verify and turn on' }).click();
  await expect(page).toHaveURL('/app');

  await page.context().clearCookies();
  await page.goto('/login');
  await page.getByLabel('Email or mobile number').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(FIXTURE_PASSWORD);
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page).toHaveURL('/login/2fa');
  await page.getByLabel('Authenticator code').fill(totp(secret));
  await page.getByRole('button', { name: 'Verify and continue' }).click();
  await expect(page).toHaveURL('/app');
});

test('Super Admin sees the 2FA switch on the dashboard @smoke', async ({ page }) => {
  const { logIn } = await import('./helpers');
  await logIn(page, 'admin@test.local', FIXTURE_PASSWORD);
  await expect(page).toHaveURL('/admin');
  await expect(page.getByRole('switch', { name: /Require two-step verification/ })).toBeChecked();
});

test('5 wrong passwords lock the account; the 6th attempt shows the lockout message @smoke', async ({
  page,
}) => {
  const email = `locked-${Date.now()}-${Math.random().toString(36).slice(2, 6)}@test.local`;
  await page.goto('/login');
  for (let i = 0; i < 5; i++) {
    await page.getByLabel('Email or mobile number').fill(email);
    await page.getByLabel('Password', { exact: true }).fill('wrong-password');
    await submitAndWait(page, 'Log in'); // each attempt must reach the server before the next
    await expect(page.getByRole('alert').filter({ hasText: 'incorrect' })).toBeVisible();
  }
  await page.getByLabel('Password', { exact: true }).fill('wrong-password');
  await submitAndWait(page, 'Log in');
  await expect(
    page.getByRole('alert').filter({ hasText: /Too many attempts\. Try again in 1[45] minutes/ }),
  ).toBeVisible();
});

function base32Decode(b32: string) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let bits = '';
  for (const c of b32.replace(/=+$/, '').toUpperCase())
    bits += alphabet.indexOf(c).toString(2).padStart(5, '0');
  return (bits.match(/.{8}/g) ?? []).map((b) => parseInt(b, 2));
}
