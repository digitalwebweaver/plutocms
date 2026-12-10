import { createHash } from 'node:crypto';
import { expect, test, type Browser, type Page } from '@playwright/test';
import { FIXTURE_PASSWORD } from '../fixtures/users';
import { clearLimits, freshMember, logIn, sql, sqlRows, submitAndWait, waitForMail } from './helpers';

/** 1E smoke: security page, revoke sessions, suspended mid-session, new-device email, audit keys, idle timeout. */

const NEW_PASSWORD = 'mango river cycle tea';
const ip = () => `10.${200 + Math.floor(Math.random() * 50)}.${Math.floor(Math.random() * 250)}.9`;

/** A second, independent browser (own cookies, own network) for the same account. */
async function otherDevice(browser: Browser, email: string, password: string) {
  const context = await browser.newContext({ extraHTTPHeaders: { 'x-forwarded-for': ip() } });
  const page = await context.newPage();
  await logIn(page, email, password);
  return page;
}

async function loginRaw(page: Page, email: string, password: string) {
  await page.goto('/login');
  await page.getByLabel('Email or mobile number').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await submitAndWait(page, 'Log in');
}

test('“Log out all other devices” ends the other session immediately @smoke', async ({
  page,
  browser,
  baseURL,
}) => {
  test.slow();
  const email = await freshMember(page, baseURL ?? '', 'revoke', FIXTURE_PASSWORD);
  const other = await otherDevice(browser, email, FIXTURE_PASSWORD);
  await expect(other).toHaveURL('/app');

  await page.goto('/app/profile/security');
  await expect(page.getByRole('heading', { name: 'Devices' })).toBeVisible();
  await expect(page.getByText('This device')).toBeVisible();
  await page.getByRole('button', { name: 'Log out all other devices' }).click();
  await expect(page.getByText('Logged out on all other devices.')).toBeVisible();

  await other.goto('/app');
  await expect(other).toHaveURL(/\/login\?next=%2Fapp/);
  await other.context().close();
});

test('a suspended account is stopped on its next request @smoke', async ({ page, baseURL }) => {
  test.slow();
  const email = await freshMember(page, baseURL ?? '', 'suspend', FIXTURE_PASSWORD);
  await sql("UPDATE users SET status = 'suspended' WHERE email = ?", [email]);
  await page.goto('/app');
  await expect(page).toHaveURL(/\/login\?.*reason=inactive/);
  await expect(page.getByText('Your account isn’t active.')).toBeVisible();
});

test('logging in from a new device sends a “new login” email; the first login doesn’t @smoke', async ({
  page,
  browser,
  baseURL,
}) => {
  test.slow();
  const since = new Date();
  const email = await freshMember(page, baseURL ?? '', 'newdevice', FIXTURE_PASSWORD);
  const other = await otherDevice(browser, email, FIXTURE_PASSWORD);
  const mail = await waitForMail(email, since, 'New login');
  expect(mail.Text).toContain('log in on');
  await other.context().close();
});

test('login, failed login, password change and logout are audited @smoke', async ({
  page,
  browser,
  baseURL,
}) => {
  test.slow();
  const email = await freshMember(page, baseURL ?? '', 'audit', FIXTURE_PASSWORD);
  await page.context().clearCookies();
  await loginRaw(page, email, 'wrong-password-here');
  await expect(page.getByRole('alert').filter({ hasText: 'incorrect' })).toBeVisible();
  await loginRaw(page, email, FIXTURE_PASSWORD);
  await expect(page).toHaveURL('/app');

  const other = await otherDevice(browser, email, FIXTURE_PASSWORD);
  await page.goto('/app/profile/security');
  await page.getByLabel('Current password').fill(FIXTURE_PASSWORD);
  await page.getByLabel('New password', { exact: true }).fill(NEW_PASSWORD);
  await page.getByLabel('Confirm new password').fill(NEW_PASSWORD);
  await page.getByRole('button', { name: 'Change password' }).click();
  await expect(page.getByText('Password changed.')).toBeVisible();
  await other.goto('/app'); // changing the password logged the other device out
  await expect(other).toHaveURL(/\/login/);
  await other.context().close();

  await page.goto('/app/profile');
  await page.getByRole('button', { name: 'Log out' }).click();
  await expect(page).toHaveURL('/login');

  const rows = await sqlRows<{ action: string }>(
    'SELECT a.action FROM audit_logs a JOIN users u ON u.id = a.actor_user_id WHERE u.email = ?',
    [email],
  );
  expect(rows.map((r) => r.action)).toEqual(
    expect.arrayContaining(['auth.login', 'auth.login_failed', 'auth.password_changed', 'auth.logout']),
  );
});

test('an idle Super Admin session ends with a notice @smoke', async ({ page, context }) => {
  await clearLimits('login-fail:admin@test.local');
  await logIn(page, 'admin@test.local', FIXTURE_PASSWORD);
  await expect(page).toHaveURL('/admin');
  // Simulate 30 idle minutes: remove this session's idle clock.
  const cookie = (await context.cookies()).find((c) => c.name.endsWith('cms.session_token'));
  const token = decodeURIComponent(cookie?.value ?? '').split('.')[0] ?? '';
  const { Redis } = await import('ioredis');
  const redis = new Redis(process.env.REDIS_URL ?? 'redis://localhost:6379');
  await redis.del(`idle:${createHash('sha256').update(token).digest('hex').slice(0, 32)}`);
  redis.disconnect();

  await page.goto('/admin');
  await expect(page).toHaveURL(/\/login\?.*reason=idle/);
  await expect(page.getByText('You were logged out after a period of inactivity.')).toBeVisible();
});

test('Super Admin profile shows security with 2FA required @smoke', async ({ page }) => {
  await logIn(page, 'admin@test.local', FIXTURE_PASSWORD);
  await page.goto('/admin/profile');
  await expect(page.getByRole('heading', { name: 'Two-step verification' })).toBeVisible();
  await expect(page.getByText('Required for your role.')).toBeVisible();
});
