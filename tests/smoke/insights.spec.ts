import { expect, test, type Page } from '@playwright/test';
import { FIXTURE_PASSWORD } from '../fixtures/users';
import { logIn } from './helpers';

/** 5D smoke: a visitor views a page and taps WhatsApp → the member's insights count it; the LT sees analytics. */
const stat = async (page: Page, label: string) => {
  await page.goto('/app/insights?days=7');
  const text = await page
    .getByRole('list', { name: 'Totals' })
    .getByRole('listitem')
    .filter({ has: page.getByText(label, { exact: true }) })
    .innerText();
  return Number(text.replace(/[^\d]/g, ''));
};

test('page view and WhatsApp tap show up in insights @smoke', async ({ browser, page }) => {
  await logIn(page, 'member.published@test.local', FIXTURE_PASSWORD);
  const before = await stat(page, 'WhatsApp');

  const ctx = await browser.newContext();
  await ctx.route('https://wa.me/**', (r) => r.abort());
  const visitor = await ctx.newPage();
  await visitor.goto('/bytenap-networks');
  await expect(visitor.getByRole('button', { name: 'Share' })).toBeVisible();
  const popup = visitor.waitForEvent('popup').catch(() => null);
  await visitor.getByRole('link', { name: 'WhatsApp' }).filter({ visible: true }).first().click();
  await (await popup)?.close();

  await expect.poll(() => stat(page, 'WhatsApp'), { timeout: 15_000 }).toBeGreaterThan(before);
  expect(await stat(page, 'Page views')).toBeGreaterThan(0);
  await expect(page.getByRole('heading', { name: 'Where visitors came from' })).toBeVisible();
  await ctx.close();
});

test('LT sees chapter analytics; members get 403 @smoke', async ({ browser }) => {
  const lt = await (await browser.newContext()).newPage();
  await logIn(lt, 'president@test.local', FIXTURE_PASSWORD);
  await lt.goto('/lt');
  await lt
    .getByRole('main')
    .getByRole('link', { name: /Analytics/ })
    .click();
  await expect(lt.getByRole('heading', { level: 1, name: 'Chapter analytics' })).toBeVisible();
  await expect(lt.getByRole('list', { name: 'Pages that need work' })).toContainText('Bytenap Networks');

  const m = await (await browser.newContext()).newPage();
  await logIn(m, 'member.published@test.local', FIXTURE_PASSWORD);
  expect((await m.goto('/lt/analytics'))?.status()).toBe(403);
});
