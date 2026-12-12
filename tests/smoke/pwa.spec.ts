import { expect, test } from '@playwright/test';
import { FIXTURE_PASSWORD } from '../fixtures/users';
import { logIn } from './helpers';

/** 3A smoke: manifest, installability, offline shell, offline banner, tab bar vs sidebar. */

test('manifest and icons are served @smoke', async ({ request }) => {
  const res = await request.get('/manifest.webmanifest');
  expect(res.status()).toBe(200);
  const m = (await res.json()) as {
    start_url: string;
    display: string;
    theme_color: string;
    icons: { src: string; sizes: string; purpose: string }[];
  };
  expect(m).toMatchObject({ start_url: '/app', display: 'standalone', theme_color: '#0B4A6B' });
  expect(m.icons.map((i) => `${i.sizes} ${i.purpose}`).sort()).toEqual([
    '192x192 any',
    '192x192 maskable',
    '512x512 any',
    '512x512 maskable',
  ]);
  for (const i of m.icons) expect((await request.get(i.src)).status()).toBe(200);
  expect((await request.get('/pwa/apple-touch-icon.png')).status()).toBe(200);
  expect((await request.get('/offline.html')).status()).toBe(200);
});

test('/app is installable, works offline with the offline screen, and shows the offline banner @smoke', async ({
  page,
  context,
}, info) => {
  await logIn(page, 'member.published@test.local', FIXTURE_PASSWORD);
  await expect(page).toHaveURL('/app');
  await expect(page.locator('link[rel="manifest"]')).toHaveCount(1);
  await expect(
    page.locator('meta[name="mobile-web-app-capable"], meta[name="apple-mobile-web-app-capable"]').first(),
  ).toHaveAttribute('content', 'yes');
  expect(await page.locator('link[rel="apple-touch-startup-image"]').count()).toBeGreaterThan(5);

  // Service worker installed and controlling the page.
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  expect(await page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);

  if (info.project.name === 'desktop') {
    // Chrome's own install check (what Lighthouse's PWA audit used): no errors = installable.
    const cdp = await context.newCDPSession(page);
    const { installabilityErrors } = (await cdp.send('Page.getInstallabilityErrors')) as {
      installabilityErrors: { errorId: string }[];
    };
    expect(installabilityErrors).toEqual([]);
  }

  await context.setOffline(true);
  await expect(
    page.getByText('You’re offline. Changes can’t be saved until you’re back online.'),
  ).toBeVisible();
  await page.goto('/app/profile');
  await expect(page.getByRole('heading', { name: 'You’re offline' })).toBeVisible();
  await context.setOffline(false);
  await page.getByRole('link', { name: 'Try again' }).click();
  await expect(page).toHaveURL('/app/profile');
  await expect(page.getByRole('heading', { name: 'Ankit Parikh', level: 1 })).toBeVisible();
});

test('tab bar: 5 tabs for a member, 6 for the LT; sidebar on desktop @smoke', async ({ page }, info) => {
  const mobile = info.project.name === 'mobile';
  const tabbar = page.locator('nav[data-chrome="tabbar"]');
  const sidebar = page.locator('aside[data-chrome="sidebar"] nav');
  for (const [email, n] of [
    ['member.published@test.local', 5],
    ['president@test.local', 6],
  ] as const) {
    await page.context().clearCookies();
    await logIn(page, email, FIXTURE_PASSWORD);
    if (mobile) {
      await expect(tabbar).toBeVisible();
      await expect(tabbar.getByRole('link')).toHaveCount(n);
      await expect(sidebar).toBeHidden();
    } else {
      // Desktop lists every area the person may open, grouped (owner request 2026-12-12).
      await expect(sidebar).toBeVisible();
      await expect(sidebar.getByRole('link', { name: 'My Page' })).toBeVisible();
      await expect(sidebar.getByRole('link', { name: 'View website' })).toBeVisible();
      await expect(sidebar.getByRole('link', { name: 'Members', exact: true })).toHaveCount(n === 6 ? 1 : 0);
      await expect(tabbar).toBeHidden();
    }
  }
});
