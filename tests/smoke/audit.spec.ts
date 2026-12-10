import { expect, test } from '@playwright/test';
import { FIXTURE_PASSWORD } from '../fixtures/users';
import { logIn } from './helpers';

/** 5E smoke: LT dashboard, audit log filter + diff, CSV (President yes, VP 403), member "My activity". */
test('LT dashboard and audit log; CSV for the President only @smoke', async ({ browser }) => {
  const p = await (await browser.newContext()).newPage();
  await logIn(p, 'president@test.local', FIXTURE_PASSWORD);
  await p.goto('/lt');
  const counts = p.getByRole('list', { name: 'Needs attention' });
  await expect(counts.getByRole('link', { name: /Approvals waiting/ })).toBeVisible();
  await expect(counts.getByRole('link', { name: /Expiring soon/ })).toBeVisible();
  await expect(counts.getByRole('link', { name: /New visitors/ })).toBeVisible();
  await expect(counts.getByRole('link', { name: /Emails not delivered/ })).toBeVisible();
  await expect(p.getByRole('list', { name: 'Recent activity' }).getByRole('listitem').first()).toBeVisible();

  await p.getByRole('link', { name: 'Audit log →' }).click();
  await expect(p.getByRole('heading', { level: 1, name: 'Audit log' })).toBeVisible();
  const filter = p.getByRole('form', { name: 'Filter audit log' });
  // The President just logged in, so entries for their own member record always exist.
  await filter.getByLabel('Member').selectOption({ label: 'Dr. Suhani Nayak · Luxor Hospital' });
  await filter.getByRole('button', { name: 'Apply' }).click();
  await expect(p).toHaveURL(/member=\d+/);
  await expect(p.getByRole('list', { name: 'Audit entries' }).getByRole('listitem').first()).toBeVisible();

  const csv = await p.request.get('/lt/audit/export');
  expect(csv.status()).toBe(200);
  expect(csv.headers()['content-type']).toContain('text/csv');
  expect(await csv.text()).toContain('"Time (IST)","Actor","Action"');

  const vp = await (await browser.newContext()).newPage();
  await logIn(vp, 'vp@test.local', FIXTURE_PASSWORD);
  expect((await vp.goto('/lt/audit'))?.status()).toBe(200);
  await expect(vp.getByRole('link', { name: 'Export CSV' })).toHaveCount(0);
  expect((await vp.request.get('/lt/audit/export')).status()).toBe(403);
});

test('a member sees only their own activity @smoke', async ({ page }) => {
  await logIn(page, 'member.published@test.local', FIXTURE_PASSWORD);
  await page.goto('/app/profile');
  await page.getByRole('link', { name: /My activity/ }).click();
  await expect(page.getByRole('list', { name: 'My activity' })).toContainText('Logged in');
  expect((await page.goto('/lt/audit'))?.status()).toBe(403);
});
