import { expect, test, type Page } from '@playwright/test';
import { FIXTURE_PASSWORD } from '../fixtures/users';
import { logIn, sqlRows } from './helpers';

/**
 * 7B, NFR-DEV-002: every screen at 360, 390, 768, 1024, 1280 and 1440 px. No sideways scrolling, no script
 * errors, no failed page loads; a screenshot per screen and width. Heavy (about 150 page loads), so not
 * part of every smoke run: `--grep @responsive`.
 */
const WIDTHS = [360, 390, 768, 1024, 1280, 1440];

async function sweep(page: Page, paths: string[], tag: string, outputPath: (n: string) => string) {
  const problems: string[] = [];
  page.on('pageerror', (e) => problems.push(`${page.url()} script error: ${e.message.slice(0, 160)}`));
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: width < 800 ? 800 : 900 });
    for (const path of paths) {
      const res = await page.goto(path);
      if (!res || res.status() >= 400) problems.push(`${path} @${width}: HTTP ${res?.status()}`);
      await page.waitForLoadState('networkidle').catch(() => undefined);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      if (overflow > 0) {
        const culprits = await page.evaluate(() =>
          [...document.querySelectorAll('body *')]
            .filter((e) => e.getBoundingClientRect().right > window.innerWidth + 1)
            .slice(0, 3)
            .map((e) => `${e.tagName.toLowerCase()}.${[...e.classList].join('.')}`),
        );
        problems.push(`${path} @${width}: ${overflow}px sideways scroll (${culprits.join(', ')})`);
      }
      await page.screenshot({
        path: outputPath(`${tag}${path.replaceAll('/', '_') || '_home'}-${width}.png`),
      });
    }
  }
  expect(problems).toEqual([]);
}

test.describe.configure({ mode: 'parallel' });
test.beforeEach(({}, info) => test.skip(info.project.name !== 'desktop', 'widths are set per test'));

test('public screens at every width @responsive', async ({ page }, info) => {
  test.setTimeout(600_000);
  const [m] = await sqlRows<{ slug: string }>(
    "SELECT m.slug FROM members m JOIN users u ON u.id = m.user_id WHERE u.email = 'member.published@test.local'",
  );
  await sweep(
    page,
    [
      '/',
      '/about-us',
      '/leadership-team',
      '/chapter-members',
      `/${m?.slug}`,
      '/events',
      '/gallery',
      '/contact-us',
      '/visit',
      '/join',
      '/privacy',
      '/login',
    ],
    'public',
    (n) => info.outputPath(n),
  );
});

test('member app at every width @responsive', async ({ page }, info) => {
  test.setTimeout(600_000);
  await logIn(page, 'member.published@test.local', FIXTURE_PASSWORD);
  await sweep(
    page,
    [
      '/app',
      '/app/page',
      '/app/enquiries',
      '/app/insights',
      '/app/share',
      '/app/notifications',
      '/app/profile',
      '/app/profile/security',
      '/app/profile/data',
    ],
    'member',
    (n) => info.outputPath(n),
  );
});

test('LT and Super Admin at every width @responsive', async ({ page }, info) => {
  test.setTimeout(900_000);
  await logIn(page, 'admin@test.local', FIXTURE_PASSWORD);
  const [m] = await sqlRows<{ id: number }>(
    "SELECT m.id FROM members m JOIN users u ON u.id = m.user_id WHERE u.email = 'member.published@test.local'",
  );
  await sweep(
    page,
    [
      '/lt',
      '/lt/members',
      `/lt/members/${m?.id}`,
      '/lt/approvals',
      '/lt/membership',
      '/lt/visitors',
      '/lt/announcements',
      '/lt/audit',
      '/lt/analytics',
      '/lt/terms',
      '/lt/teams',
      '/admin',
      '/admin/settings',
      '/admin/settings/data',
      '/admin/settings/emails',
    ],
    'admin',
    (n) => info.outputPath(n),
  );
});
