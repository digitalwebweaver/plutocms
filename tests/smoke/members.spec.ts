import { expect, test, type Page } from '@playwright/test';
import { FIXTURE_PASSWORD } from '../fixtures/users';
import { logIn, sqlRows, uniqueEmail, waitForMail } from './helpers';

/** 2A smoke: add member (+ invite email), duplicate email, list/search, suspend/reactivate, 403, preview, categories. */

const asPresident = (page: Page) => logIn(page, 'president@test.local', FIXTURE_PASSWORD);

async function addMember(page: Page, email: string, name: string, business: string, invite = true) {
  await page.goto('/lt/members/new');
  await page.getByLabel('Full name').fill(name);
  await page.getByLabel('Business name').fill(business);
  await page.getByLabel('Email', { exact: true }).fill(email);
  if (!invite) await page.getByLabel('Email the invite now').uncheck();
  await page.getByRole('button', { name: 'Add member' }).click();
  await page.waitForURL(/\/lt\/members\/\d+\?created=1/);
  return Number(new URL(page.url()).pathname.split('/').pop());
}

test('President adds a member: rows created, invite email sent, shown as invite pending @smoke', async ({
  page,
}) => {
  await asPresident(page);
  const email = uniqueEmail('added');
  const since = new Date();
  const id = await addMember(page, email, 'Meera Shah', 'Shah Textiles');
  await expect(page.getByText('Member added.')).toBeVisible();
  await expect(page.getByText('Invite pending').first()).toBeVisible();

  const mail = await waitForMail(email, since, 'invited');
  expect(mail.Text).toContain('/invite/');
  const rows = await sqlRows<{ status: string; business_name: string; profiles: number }>(
    `SELECT u.status, m.business_name, (SELECT COUNT(*) FROM profiles p WHERE p.member_id = m.id AND p.state = 'draft') AS profiles
       FROM members m JOIN users u ON u.id = m.user_id WHERE m.id = ?`,
    [id],
  );
  expect(rows[0]).toMatchObject({ status: 'invited', business_name: 'Shah Textiles', profiles: 1 });
});

test('duplicate email → "already a member" @smoke', async ({ page }) => {
  await asPresident(page);
  await page.goto('/lt/members/new');
  await page.getByLabel('Full name').fill('Copy Cat');
  await page.getByLabel('Business name').fill('Copy Co');
  await page.getByLabel('Email', { exact: true }).fill('member.published@test.local');
  await page.getByRole('button', { name: 'Add member' }).click();
  await expect(page.getByText('This email is already a member.')).toBeVisible();
});

test('member list: stacked cards on phones, table on desktop; search "shah" @smoke', async ({
  page,
}, info) => {
  await asPresident(page);
  await addMember(page, uniqueEmail('shahlist'), 'Kunal Shah', 'Kunal Traders', false);
  await page.goto('/lt/members?q=shah');
  const cards = page.getByRole('list', { name: 'Members' });
  const table = page.getByRole('table');
  if (info.project.name === 'mobile') {
    await expect(cards).toBeVisible();
    await expect(table).toBeHidden();
  } else {
    await expect(table).toBeVisible();
    await expect(cards).toBeHidden();
  }
  const names = info.project.name === 'mobile' ? cards.locator('li') : table.locator('tbody tr');
  expect(await names.count()).toBeGreaterThan(0);
  for (const text of await names.allInnerTexts()) expect(text.toLowerCase()).toContain('shah');
  const noScroll = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  expect(noScroll).toBe(true);
});

test('suspend and reactivate from the member page, audited @smoke', async ({ page }) => {
  await asPresident(page);
  const id = await addMember(page, uniqueEmail('suspend'), 'Sam Patel', 'Patel Logistics', false);
  await page.getByRole('button', { name: 'Suspend' }).click();
  const dialog = page.getByRole('dialog', { name: 'Suspend Sam Patel?' });
  await dialog.getByLabel('Reason').fill('Smoke test');
  await dialog.getByRole('button', { name: 'Suspend' }).click();
  await expect(page.getByText('Member suspended and logged out.')).toBeVisible();
  await expect(page.getByText('Suspended', { exact: true }).first()).toBeVisible();
  const audit = await sqlRows<{ n: number }>(
    "SELECT COUNT(*) AS n FROM audit_logs WHERE action = 'member.status.suspended' AND target_id = ?",
    [String(id)],
  );
  expect(Number(audit[0]?.n)).toBe(1);

  await page.getByRole('button', { name: 'Reactivate' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Reactivate' }).click();
  await expect(page.getByText('Member reactivated.')).toBeVisible();
  await expect(page.getByText('Invite pending').first()).toBeVisible();
});

test('a member gets 403 on the member list @smoke', async ({ page }) => {
  await logIn(page, 'member.published@test.local', FIXTURE_PASSWORD);
  const res = await page.goto('/lt/members');
  expect(res?.status()).toBe(403);
});

test('preview as member is read-only @smoke', async ({ page }) => {
  await asPresident(page);
  const [m] = await sqlRows<{ id: number }>(
    "SELECT m.id FROM members m JOIN users u ON u.id = m.user_id WHERE u.email = 'member.published@test.local'",
  );
  await page.goto(`/lt/members/${m?.id}`);
  await page.getByRole('link', { name: 'Preview as member' }).click();
  await expect(page.getByText('Preview as Ankit Parikh. This is what they see.')).toBeVisible();
  const preview = page.locator('main[data-preview]');
  await expect(preview).toHaveAttribute('inert', '');
  await expect(preview.getByRole('heading', { level: 1 })).toContainText('Ankit');
  await expect(preview.locator('button').first()).toBeDisabled();
});

test('categories: add one and see it listed @smoke', async ({ page }) => {
  await asPresident(page);
  const name = `Smoke Category ${Date.now().toString(36)}`;
  await page.goto('/lt/categories');
  // Each category row also has a (hidden) rename field labelled Name: use the add form's field.
  await page.locator('#cat-name').fill(name);
  await page.getByRole('button', { name: 'Add category' }).click();
  // The name also appears in other rows' (hidden) “merge into” lists: check the row title.
  await expect(page.locator('li > span > span.font-semibold', { hasText: name })).toBeVisible();
});
