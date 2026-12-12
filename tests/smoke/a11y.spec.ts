import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { FIXTURE_PASSWORD } from '../fixtures/users';
import { logIn, sqlRows } from './helpers';

/** 7A: axe sweep (WCAG 2.2 AA, NFR-A11Y) of public, member, LT and Super Admin screens: no serious/critical issues. */

async function sweep(page: Page, paths: string[]) {
  const found: string[] = [];
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const path of paths) {
    const res = await page.goto(path);
    expect(res?.status(), path).toBeLessThan(400);
    // Check the settled page: scroll-reveal sections fade in, and axe would measure them mid-fade.
    await page.evaluate(() => document.querySelectorAll('.reveal').forEach((e) => e.classList.add('is-in')));
    await page.waitForTimeout(100);
    const axe = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
      .analyze();
    for (const v of axe.violations)
      if (v.impact === 'serious' || v.impact === 'critical')
        found.push(`${path} ${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);
  }
  expect(found).toEqual([]);
}

test('public screens @smoke', async ({ page }) => {
  test.setTimeout(120_000);
  const [m] = await sqlRows<{ slug: string }>(
    "SELECT m.slug FROM members m JOIN users u ON u.id = m.user_id WHERE u.email = 'member.published@test.local'",
  );
  await sweep(page, [
    '/',
    '/chapter-members',
    `/${m?.slug}`,
    '/visit',
    '/join',
    '/privacy',
    '/login',
    '/forgot-password',
  ]);
});

test('member app @smoke', async ({ page }) => {
  test.setTimeout(120_000);
  await logIn(page, 'member.published@test.local', FIXTURE_PASSWORD);
  await sweep(page, [
    '/app',
    '/app/page',
    '/app/enquiries',
    '/app/insights',
    '/app/share',
    '/app/notifications',
    '/app/profile',
    '/app/profile/security',
    '/app/profile/data',
  ]);
});

test('LT and Super Admin @smoke', async ({ page }) => {
  test.setTimeout(150_000);
  await logIn(page, 'admin@test.local', FIXTURE_PASSWORD);
  const [m] = await sqlRows<{ id: number }>(
    "SELECT m.id FROM members m JOIN users u ON u.id = m.user_id WHERE u.email = 'member.published@test.local'",
  );
  await sweep(page, [
    '/admin',
    '/admin/settings',
    '/admin/settings/data',
    '/admin/settings/emails',
    '/lt',
    '/lt/members',
    `/lt/members/${m?.id}`,
    '/lt/approvals',
    '/lt/membership',
    '/lt/visitors',
    '/lt/audit',
    '/lt/analytics',
  ]);
});
