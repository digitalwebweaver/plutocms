import { expect, test, type Page } from '@playwright/test';
import { FIXTURE_PASSWORD } from '../fixtures/users';
import { logIn } from './helpers';

/** 1C smoke: /lt/terms for President, 403 for others, overlap rule in the add-term sheet. */

const loginAs = (page: Page, email: string) => logIn(page, email, FIXTURE_PASSWORD);

test('President opens LT terms from the dashboard and sees the current team @smoke', async ({ page }) => {
  await loginAs(page, 'president@test.local');
  await page
    .getByRole('main')
    .getByRole('link', { name: /LT terms/ })
    .click();
  await expect(page).toHaveURL('/lt/terms');
  await expect(page.getByRole('heading', { name: 'Leadership team terms' })).toBeVisible();
  for (const name of ['Dr. Suhani Nayak', 'Test Secretary', 'Test Treasurer']) {
    // Scope to <main>: on phones the (hidden) desktop sidebar also shows the user's name.
    await expect(page.getByRole('main').getByText(name, { exact: true }).first()).toBeVisible();
  }
});

test('a clashing President term is refused with a clear message @smoke', async ({ page }) => {
  await loginAs(page, 'president@test.local');
  await page.goto('/lt/terms');
  await page.getByRole('button', { name: 'Add term' }).click();
  const sheet = page.getByRole('dialog', { name: 'Add an LT term' });
  await sheet.getByLabel('Member').selectOption({ label: 'Ankit Parikh · Bytenap Networks' });
  await sheet.getByLabel('Role').selectOption('president');
  await sheet.getByRole('button', { name: 'Add term' }).click();
  await expect(sheet.getByText(/is President from/)).toBeVisible();
});

for (const email of ['vp@test.local', 'member.published@test.local']) {
  test(`${email} gets 403 on /lt/terms @smoke`, async ({ page }) => {
    await loginAs(page, email);
    const res = await page.goto('/lt/terms');
    expect(res?.status()).toBe(403);
  });
}
