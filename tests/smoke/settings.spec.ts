import { expect, test, type Page } from '@playwright/test';
import { FIXTURE_PASSWORD } from '../fixtures/users';
import { logIn, sql, waitForMail } from './helpers';

/**
 * 6A smoke (FR-SET): these change chapter-wide settings, so they run in their own Playwright project after
 * every other spec (playwright.config.ts), one at a time.
 */
test.describe.configure({ mode: 'serial' });

const PAGES = ['/luxor-hospital', '/bytenap-networks'];

async function saveGroup(page: Page, group: string, change: (p: Page) => Promise<void>) {
  await page.goto(`/admin/settings/${group}`);
  await change(page);
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByText(/^Saved$/)).toBeVisible();
}

test('LT cannot open settings; Super Admin sees system health @smoke', async ({ browser }) => {
  const lt = await (await browser.newContext()).newPage();
  await logIn(lt, 'president@test.local', FIXTURE_PASSWORD);
  expect((await lt.goto('/admin/settings/member_page'))?.status()).toBe(403);
  expect((await lt.request.get('/admin/export')).status()).toBe(403);

  const page = await (await browser.newContext()).newPage();
  await logIn(page, 'admin@test.local', FIXTURE_PASSWORD);
  await page.goto('/admin');
  const health = page.getByRole('list', { name: 'System health' });
  await expect(health.getByRole('listitem').filter({ hasText: 'Database' })).toContainText('OK');
  await expect(health.getByRole('listitem').filter({ hasText: 'Redis' })).toContainText('OK');
  await expect(health.getByRole('listitem').filter({ hasText: 'Worker' })).toContainText('OK');
});

test('badges off → gone from two member pages; restore defaults → back @smoke', async ({ page }) => {
  // A second published page with a badge (the President's page has one already).
  await sql(
    `INSERT INTO team_assignments (team_id, member_id, position, display_title, starts_on, ends_on)
     SELECT t.id, m.id, 'lead', 'Growth Lead', CURDATE() - INTERVAL 1 DAY, CURDATE() + INTERVAL 60 DAY
     FROM members m JOIN users u ON u.id = m.user_id JOIN chapter_teams t ON t.chapter_id = m.chapter_id
     WHERE u.email = 'member.published@test.local' LIMIT 1`,
  );
  await logIn(page, 'admin@test.local', FIXTURE_PASSWORD);
  await saveGroup(page, 'member_page', (p) =>
    p.getByRole('switch', { name: 'Show chapter role badges' }).uncheck(),
  );
  for (const path of PAGES) {
    await page.goto(path);
    await expect(page.locator('.mpa-card h1')).toBeVisible();
    await expect(page.locator('.mp-badges')).toHaveCount(0);
  }

  await page.goto('/admin/settings/member_page');
  await page.getByRole('button', { name: 'Restore defaults' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Restore defaults' }).click();
  await expect(page.getByRole('switch', { name: 'Show chapter role badges' })).toBeChecked();
  for (const path of PAGES) {
    await page.goto(path);
    await expect(page.locator('.mp-badges .badge').first()).toBeVisible();
  }
});

test('invalid value → field error, nothing saved @smoke', async ({ page }) => {
  await logIn(page, 'admin@test.local', FIXTURE_PASSWORD);
  await page.goto('/admin/settings/member_page');
  await page.getByLabel('Gallery photo limit').fill('-1');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByText('0 or more')).toBeVisible();
  await page.reload();
  await expect(page.getByLabel('Gallery photo limit')).toHaveValue('30');
});

test('maintenance mode: public pages 503 + Retry-After; login still works @smoke', async ({ page }) => {
  await logIn(page, 'admin@test.local', FIXTURE_PASSWORD);
  await saveGroup(page, 'data', async (p) => {
    await p.getByRole('switch', { name: 'Maintenance mode' }).check();
    await p.getByLabel('Maintenance message').fill('Upgrading the site. Back by 6 pm.');
  });
  try {
    // The server re-reads the switch every 5 s.
    await expect.poll(async () => (await page.request.get('/')).status(), { timeout: 15_000 }).toBe(503);
    const res = await page.request.get('/chapter-members');
    expect(res.headers()['retry-after']).toBe('3600');
    expect(await res.text()).toContain('Back by 6 pm.');
    expect((await page.request.get('/login')).status()).toBe(200);
    await page.goto('/admin'); // the Super Admin keeps working
    await expect(page.getByText('Maintenance mode is on')).toBeVisible();
  } finally {
    await saveGroup(page, 'data', (p) => p.getByRole('switch', { name: 'Maintenance mode' }).uncheck());
  }
  await expect.poll(async () => (await page.request.get('/')).status(), { timeout: 15_000 }).toBe(200);
});

test('email template: edit, live preview, send test, restore default @smoke', async ({ page }) => {
  await logIn(page, 'admin@test.local', FIXTURE_PASSWORD);
  await page.goto('/admin/settings/emails/announcement');
  const subject = page.getByLabel('Subject');
  await subject.fill('News: {{title}}');
  await expect(page.getByRole('region', { name: 'Preview' })).toContainText(
    'News: Meeting moved to Thursday',
  );
  const since = new Date();
  await page.getByRole('button', { name: 'Send me a test' }).click();
  const mail = await waitForMail('admin@test.local', since, '[Test] News');
  expect(mail.Text).toContain('This week’s meeting is on Thursday');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText(/^Saved$/)).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: 'Restore default' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Restore default' }).click();
  await expect(page.getByLabel('Subject')).toHaveValue('{{title}}');
});
