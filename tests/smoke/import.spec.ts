import { expect, test } from '@playwright/test';
import { FIXTURE_PASSWORD } from '../fixtures/users';
import { logIn, sqlRows, uniqueEmail } from './helpers';

/** 2B smoke: a 5-row CSV import (one bad row) through preview, confirm, background job and report. */
test('bulk import: preview flags the bad row, job imports 4 members @smoke', async ({ page }) => {
  await logIn(page, 'president@test.local', FIXTURE_PASSWORD);
  const emails = [1, 2, 3, 4].map((i) => uniqueEmail(`import${i}`));
  const csv = [
    'Name,Business name,Email,Mobile,City,Joined on',
    ...emails.map((e, i) => `Import Person ${i + 1},Import Co ${i + 1},${e},,Vadodara,0${i + 1}/04/2024`),
    'Broken Row,Broken Co,not-an-email,,,31/02/2024',
  ].join('\n');

  await page.goto('/lt/members');
  await page.getByRole('link', { name: 'Import', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Import members', level: 1 })).toBeVisible();
  await page.getByLabel('Spreadsheet').setInputFiles({
    name: 'roster.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from(csv),
  });
  await page.getByRole('button', { name: 'Check file' }).click();

  const problems = page.getByRole('list', { name: 'Rows with problems' });
  await expect(problems).toContainText('Row 6');
  await expect(problems).toContainText('Enter a valid email address');
  await expect(problems).toContainText('Joined on: use DD/MM/YYYY or YYYY-MM-DD');
  await expect(page.getByRole('list', { name: 'Ready to import' }).locator('li')).toHaveCount(4);
  // Nothing saved at preview.
  const before = await sqlRows<{ n: number }>(
    'SELECT COUNT(*) AS n FROM users WHERE email IN (?, ?, ?, ?)',
    emails,
  );
  expect(Number(before[0]?.n)).toBe(0);

  await page.getByRole('button', { name: 'Import 4 members' }).click();
  await page.waitForURL(/\/lt\/members\/import\?job=/);
  await expect(page.getByText('Import finished: 4 members added.')).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole('list', { name: 'Skipped rows' })).toContainText('Row 6');

  const after = await sqlRows<{ status: string }>(
    'SELECT status FROM users WHERE email IN (?, ?, ?, ?)',
    emails,
  );
  expect(after.map((r) => r.status)).toEqual(['invited', 'invited', 'invited', 'invited']);
  const noScroll = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  expect(noScroll).toBe(true);
});

test('import template downloads @smoke', async ({ request }) => {
  const res = await request.get('/templates/member-import-template.csv');
  expect(res.status()).toBe(200);
  expect(await res.text()).toContain('Name,Business name,Email,Mobile,Category,City,Joined on');
});
