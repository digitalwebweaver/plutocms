import { expect, test } from '@playwright/test';
import { FIXTURE_PASSWORD } from '../fixtures/users';
import { logIn } from './helpers';

/** 5A smoke: the home page renders live members; the LT edits a block and `/` shows it; a visitor requests a seat. */
test('chapter home: LT edit shows on the home page @smoke', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'one run is enough: the block is chapter-wide');
  const heading = `Be our guest ${Date.now().toString(36)}`;
  await logIn(page, 'president@test.local', FIXTURE_PASSWORD);
  await page.goto('/lt');
  await page.getByRole('link', { name: /Chapter page/ }).click();
  await expect(page).toHaveURL(/\/lt\/chapter$/);
  await page.getByText('Visit the chapter', { exact: true }).click();
  const form = page.getByRole('form', { name: 'Visit the chapter' });
  await form.getByLabel('Heading').fill(heading);
  await form.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Visit the chapter: saved')).toBeVisible();
  await page.goto('/');
  await expect(page.getByRole('heading', { name: heading })).toBeVisible();
});

test('chapter home: visitor requests a seat @smoke', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.locator('#members')).toContainText(/\w/);
  const form = page.getByRole('form', { name: 'Request a seat' });
  await form.getByLabel('Full name').fill('Priya Visitor');
  await form.getByLabel('Phone').fill(`98${String(Date.now()).slice(-8)}`);
  await page.waitForTimeout(3100); // forms filled faster than 3 s are treated as bots
  await form.getByRole('button', { name: 'Request a seat' }).click();
  await expect(page.getByRole('status')).toContainText('Thank you, Priya.');
});

test('revealed sections stay visible when hovered (Cycle pauses) @smoke', async ({ page }) => {
  await page.goto('/');
  const cycle = page.locator('.cycle');
  await cycle.scrollIntoViewIfNeeded();
  await expect(cycle).toHaveCSS('opacity', '1');
  await cycle.hover();
  await expect(cycle).toHaveClass(/is-paused/);
  await page.waitForTimeout(1000); // longer than the 0.8 s fade
  await expect(cycle).toHaveCSS('opacity', '1');
});
