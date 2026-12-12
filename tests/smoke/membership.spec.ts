import { expect, test } from '@playwright/test';
import { addDays, formatDate, todayIn } from '../../src/lib/format';
import { FIXTURE_PASSWORD } from '../fixtures/users';
import { logIn, sqlRows, uniqueEmail } from './helpers';

/** 2C smoke: set/renew expiry from the Membership tab, 30-day list, member's own card. */
test('LT sets an expiry date, renews it, and sees the member in the 30-day list @smoke', async ({ page }) => {
  await logIn(page, 'president@test.local', FIXTURE_PASSWORD);
  await page.goto('/lt/members/new');
  const name = `Renew ${Date.now().toString(36)}`;
  await page.getByLabel('Full name').fill(name);
  await page.getByLabel('Business name').fill('Renew Co');
  await page.getByLabel('Email', { exact: true }).fill(uniqueEmail('renew'));
  await page.getByLabel('Email the invite now').uncheck();
  await page.getByRole('button', { name: 'Add member' }).click();
  await page.waitForURL(/\/lt\/members\/\d+\?created=1/);
  const id = Number(new URL(page.url()).pathname.split('/').pop());

  await page.getByRole('main').getByRole('link', { name: 'Membership', exact: true }).click();
  await page.getByRole('button', { name: 'Set expiry date' }).click();
  const in10 = addDays(todayIn(), 10);
  await page.getByLabel('New expiry date').fill(in10);
  await page.getByRole('dialog').getByRole('button', { name: 'Set expiry date' }).click();
  await expect(page.getByText('Membership renewed.')).toBeVisible();
  await expect(page.getByText('10 days left')).toBeVisible();
  await expect(page.getByText('Expiring soon').first()).toBeVisible();

  await page.goto('/lt/membership?filter=30');
  await expect(page.getByRole('link', { name: new RegExp(name) }).first()).toBeVisible();

  await page.goto(`/lt/members/${id}?tab=membership`);
  await page.getByRole('button', { name: 'Renew' }).click();
  const next = addDays(in10, 365);
  await page.getByLabel('New expiry date').fill(next);
  await page.getByLabel('Note').fill('Fee received');
  await page.getByRole('dialog').getByRole('button', { name: 'Renew' }).click();
  await expect(page.getByText('Membership renewed.')).toBeVisible();
  const history = page.getByRole('list', { name: 'Renewal history' });
  await expect(history).toContainText(`${formatDate(in10)} → ${formatDate(next)}`);
  await expect(history).toContainText('Fee received');

  const rows = await sqlRows<{ n: number }>(
    'SELECT COUNT(*) AS n FROM membership_renewals WHERE member_id = ?',
    [id],
  );
  expect(Number(rows[0]?.n)).toBe(2);
});

test('member sees their own membership card and the renewal prompt @smoke', async ({ page }) => {
  await logIn(page, 'member.draft@test.local', FIXTURE_PASSWORD);
  await expect(page.getByText('LVB Pluto membership')).toBeVisible();
  await expect(page.getByText(formatDate(addDays(todayIn(), 20)))).toBeVisible();
  await expect(page.getByText('Your membership is due for renewal. Contact the LT to renew.')).toBeVisible();
});

test('a member gets 403 on the membership list @smoke', async ({ page }) => {
  await logIn(page, 'member.published@test.local', FIXTURE_PASSWORD);
  const res = await page.goto('/lt/membership');
  expect(res?.status()).toBe(403);
});
