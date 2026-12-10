import { expect, test } from '@playwright/test';
import { smokeRoutes } from './routes';

for (const route of smokeRoutes) {
  test(`${route.path} → ${route.status} without console errors @smoke`, async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (msg) => msg.type() === 'error' && errors.push(msg.text()));
    page.on('pageerror', (err) => errors.push(err.message));

    const res = await page.goto(route.path);
    expect(res?.status()).toBe(route.status);
    if (route.finalPath) expect(new URL(page.url()).pathname).toBe(route.finalPath);
    await expect(page.locator('h1').first()).toBeVisible();
    // A non-200 document makes the browser log "Failed to load resource"; that's the expected status, not a bug.
    const unexpected =
      route.status === 200 ? errors : errors.filter((e) => !e.startsWith('Failed to load resource'));
    expect(unexpected).toEqual([]);
  });
}
