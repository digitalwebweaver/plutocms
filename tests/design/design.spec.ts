import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

/** 0B acceptance: gallery and shell render, axe clean, no horizontal scroll, shell switches at 1024px. */
const pages = ['/dev/design', '/dev/design/shell'];
const widths = [360, 390, 1280];

for (const path of pages) {
  for (const width of widths) {
    test(`${path} at ${width}px`, async ({ page }, info) => {
      await page.setViewportSize({ width, height: 900 });
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));

      const res = await page.goto(path);
      expect(res?.status()).toBe(200);

      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow, 'horizontal scroll').toBeLessThanOrEqual(0);

      const axe = await new AxeBuilder({ page }).analyze();
      const serious = axe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
      expect(serious.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);

      expect(errors).toEqual([]);
      await page.screenshot({
        path: info.outputPath(`${path.replaceAll('/', '_')}-${width}.png`),
        fullPage: true,
      });
    });
  }
}

test('shell: bottom tab bar on phones, sidebar on desktop', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/dev/design/shell');
  const tabBar = page.locator('nav[aria-label="Main"]').filter({ has: page.locator('ul.grid') });
  await expect(tabBar).toBeVisible();
  await expect(tabBar.getByRole('link')).toHaveCount(5);
  await expect(page.locator('aside')).toBeHidden();
  await expect(tabBar.getByRole('link', { name: 'Home' })).toHaveAttribute('aria-current', 'page');

  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(page.locator('aside')).toBeVisible();
  await expect(tabBar).toBeHidden();
});

test('bottom sheet opens, traps focus and closes with Escape', async ({ page }) => {
  await page.goto('/dev/design');
  const sheet = page.getByRole('dialog', { name: 'Add a service' });
  // Dev server hydrates late: retry the click until React has attached the handler.
  await expect(async () => {
    await page.getByRole('button', { name: 'Open bottom sheet' }).click();
    await expect(sheet).toBeVisible({ timeout: 1000 });
  }).toPass({ timeout: 20_000 });
  await expect(sheet.getByLabel('Service name')).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(sheet.locator(':focus')).toHaveCount(1); // focus stays inside the sheet
  await page.keyboard.press('Escape');
  await expect(sheet).toBeHidden();
});
