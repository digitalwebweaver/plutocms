import { expect, test, type Page } from '@playwright/test';
import { FIXTURE_PASSWORD } from '../fixtures/users';
import { clearLimits, logIn, submitAndWait } from './helpers';

/** 1A smoke: password login per role (with 2FA where enrolled), role redirect, 403, guest redirect, cookies, logout. */

/** Our form error (Next.js also renders a hidden role=alert route announcer). */
const errorAlert = (page: Page) =>
  page.getByRole('alert').filter({ hasText: 'Email or password is incorrect.' });

async function submitLogin(page: Page, identifier: string, password = FIXTURE_PASSWORD) {
  await page.getByLabel('Email or mobile number').fill(identifier);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await submitAndWait(page, 'Log in'); // the previous error stays visible, so wait for this attempt
}

for (const [email, home] of [
  ['admin@test.local', '/admin'],
  ['president@test.local', '/lt'],
  ['member.published@test.local', '/app'],
] as const) {
  test(`${email} logs in and lands on ${home} @smoke`, async ({ page, context }) => {
    await logIn(page, email, FIXTURE_PASSWORD);
    await expect(page).toHaveURL(home);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

    const cookie = (await context.cookies()).find((c) => c.name.endsWith('cms.session_token'));
    expect(cookie, 'session cookie').toBeTruthy();
    expect(cookie?.httpOnly).toBe(true);
    expect(cookie?.sameSite).toBe('Lax');
  });
}

test('member logs in with a mobile number in local format @smoke', async ({ page }) => {
  await page.goto('/login');
  await submitLogin(page, '98240 12345');
  await expect(page).toHaveURL('/app');
});

test('wrong password shows one generic message @smoke', async ({ page }) => {
  const unknown = `nobody-${Date.now()}@test.local`;
  await clearLimits('login-fail:member.draft@test.local');
  await page.goto('/login');
  await submitLogin(page, 'member.draft@test.local', 'not-the-password');
  await expect(errorAlert(page)).toBeVisible();
  await submitLogin(page, unknown, 'not-the-password');
  await expect(errorAlert(page)).toBeVisible();
  await expect(page).toHaveURL(/\/login/);
  // One failure doesn't block the right password (and a success clears the counter)
  await submitLogin(page, 'member.draft@test.local');
  await expect(page).toHaveURL('/app');
});

test('suspended member cannot log in @smoke', async ({ page }) => {
  // Every run records a failure for this account; start from zero so lockout doesn't mask the check.
  await clearLimits('login-fail:member.suspended@test.local');
  await page.goto('/login');
  await submitLogin(page, 'member.suspended@test.local');
  await expect(errorAlert(page)).toBeVisible();
});

test('guest opening /lt goes to login, then back to /lt after 2FA @smoke', async ({ page }) => {
  const res = await page.goto('/lt');
  expect(res?.url()).toContain('/login?next=%2Flt');
  await logIn(page, 'president@test.local', FIXTURE_PASSWORD);
  await expect(page).toHaveURL('/lt');
});

test('member opening /lt gets the 403 page @smoke', async ({ page }) => {
  await logIn(page, 'member.published@test.local', FIXTURE_PASSWORD);
  await expect(page).toHaveURL('/app');
  const res = await page.goto('/lt');
  expect(res?.status()).toBe(403);
  await expect(page.getByRole('heading', { name: 'You don’t have access to this page.' })).toBeVisible();
});

test('logout ends the session @smoke', async ({ page }) => {
  await logIn(page, 'member.published@test.local', FIXTURE_PASSWORD);
  await expect(page).toHaveURL('/app');
  await page.getByRole('button', { name: 'Log out' }).first().click();
  await expect(page).toHaveURL('/login');
  await page.goto('/app');
  await expect(page).toHaveURL(/\/login\?next=%2Fapp/);
});
