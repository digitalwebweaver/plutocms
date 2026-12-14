import { expect, test } from '@playwright/test';
import { FIXTURE_PASSWORD } from '../fixtures/users';
import { codeIn, inviteMember, linkIn, sql, sqlRows, uniqueEmail, waitForMail } from './helpers';

/** 1B smoke: invite → set password → /app; used/expired links; forgot → reset; email-code login. */

const NEW_PASSWORD = 'mango river cycle tea';

test('invite: email → link → set password → active → /app; link then reports "used" @smoke', async ({
  page,
  baseURL,
}) => {
  test.slow(); // starts the `pnpm user:invite` CLI in a separate process
  const email = uniqueEmail('invite');
  const since = new Date();
  inviteMember(email, 'Riya Shah', 'Shah Interiors', baseURL ?? '');
  const link = linkIn((await waitForMail(email, since)).Text, '/invite/');

  await page.goto(link);
  await expect(page.getByRole('heading', { name: 'Welcome, Riya' })).toBeVisible();

  // Too-common password → field error, nothing changes
  await page.getByLabel('New password').fill('Password@123');
  await page.getByLabel('Confirm password').fill('Password@123');
  await page.getByRole('checkbox', { name: /I agree to the privacy notice/ }).check();
  await page.getByRole('button', { name: 'Set password and continue' }).click();
  await expect(page.getByText('This password is too easy to guess', { exact: false })).toBeVisible();

  await page.getByLabel('New password').fill(NEW_PASSWORD);
  await page.getByLabel('Confirm password').fill(NEW_PASSWORD);
  await page.getByRole('checkbox', { name: /I agree to the privacy notice/ }).check();
  await page.getByRole('button', { name: 'Set password and continue' }).click();
  await expect(page).toHaveURL('/app');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Riya');

  await page.context().clearCookies();
  await page.goto(link);
  await expect(page.getByRole('heading', { name: 'This link has already been used' })).toBeVisible();
});

test('invite: an 8-day-old link shows "expired" @smoke', async ({ page, baseURL }) => {
  test.slow(); // starts the `pnpm user:invite` CLI in a separate process
  const email = uniqueEmail('expired');
  const since = new Date();
  inviteMember(email, 'Old Invite', 'Old Co', baseURL ?? '');
  const link = linkIn((await waitForMail(email, since)).Text, '/invite/');
  await sql(
    'UPDATE invites i JOIN users u ON u.id = i.user_id SET i.expires_at = NOW() - INTERVAL 1 DAY WHERE u.email = ?',
    [email],
  );
  await page.goto(link);
  await expect(page.getByRole('heading', { name: 'This invite link has expired' })).toBeVisible();
});

test('forgot → reset password → log in with the new password @smoke', async ({ page, baseURL }) => {
  test.slow(); // starts the `pnpm user:invite` CLI in a separate process
  // Fresh account so the shared fixture passwords stay unchanged.
  const email = uniqueEmail('reset');
  let since = new Date();
  inviteMember(email, 'Reset Tester', 'Reset Co', baseURL ?? '');
  await page.goto(linkIn((await waitForMail(email, since)).Text, '/invite/'));
  await page.getByLabel('New password').fill(FIXTURE_PASSWORD);
  await page.getByLabel('Confirm password').fill(FIXTURE_PASSWORD);
  await page.getByRole('checkbox', { name: /I agree to the privacy notice/ }).check();
  await page.getByRole('button', { name: 'Set password and continue' }).click();
  await expect(page).toHaveURL('/app');
  await page.context().clearCookies();

  await page.goto('/forgot-password');
  await page.getByLabel('Email').fill(email);
  since = new Date();
  await page.getByRole('button', { name: 'Send reset link' }).click();
  await expect(page.getByText('a reset link is on its way', { exact: false })).toBeVisible();
  await page.goto(linkIn((await waitForMail(email, since)).Text, '/reset-password/'));
  await page.getByLabel('New password').fill(NEW_PASSWORD);
  await page.getByLabel('Confirm password').fill(NEW_PASSWORD);
  await page.getByRole('button', { name: 'Save new password' }).click();
  await expect(page).toHaveURL('/login?reset=1');
  await expect(page.getByText('Password updated.')).toBeVisible();

  await page.getByLabel('Email or mobile number').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(NEW_PASSWORD);
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page).toHaveURL('/app');
});

test('forgot password answers the same for unknown emails @smoke', async ({ page }) => {
  await page.goto('/forgot-password');
  await page.getByLabel('Email').fill(uniqueEmail('nobody'));
  await page.getByRole('button', { name: 'Send reset link' }).click();
  await expect(page.getByText('a reset link is on its way', { exact: false })).toBeVisible();
});

test('email code: invited member logs in with a code, becomes active (D100) @smoke', async ({
  page,
  baseURL,
}) => {
  test.slow(); // starts the `pnpm user:invite` CLI in a separate process
  const email = uniqueEmail('code');
  inviteMember(email, 'Code Tester', 'Code Co', baseURL ?? '');
  await page.goto('/login');
  await page.getByRole('radio', { name: 'Email me a code' }).click();
  await page.getByLabel('Email or mobile number').fill(email);
  const since = new Date();
  await page.getByRole('button', { name: 'Email me a code' }).click();
  await expect(page.getByText('we’ve emailed it a 6-digit code', { exact: false })).toBeVisible();
  const code = codeIn((await waitForMail(email, since, 'login code')).Text);

  // A wrong code is refused; the right one logs in (privacy notice first: no invite form was used).
  await page.getByLabel('Code from your email').fill(code === '000000' ? '111111' : '000000');
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page.getByText('That code is wrong or has expired', { exact: false })).toBeVisible();
  await page.getByLabel('Code from your email').fill(code);
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page).not.toHaveURL(/\/login/);
  const [user] = await sqlRows<{ status: string }>('SELECT status FROM users WHERE email = ?', [email]);
  expect(user?.status).toBe('active');

  // The plugin's own HTTP endpoints are closed: codes only go through the login page's actions.
  expect(
    (
      await page.request.post('/api/auth/email-otp/send-verification-otp', {
        data: { email, type: 'sign-in' },
      })
    ).status(),
  ).toBe(404);
  expect(
    (await page.request.post('/api/auth/sign-in/email-otp', { data: { email, otp: code } })).status(),
  ).toBe(404);
});
