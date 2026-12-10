import { expect, test } from '@playwright/test';
import { FIXTURE_PASSWORD } from '../fixtures/users';
import { logIn, sqlRows } from './helpers';

/** 3C smoke: edit the Hero (auto-save + reload), add a service, LT edits under a banner (audited). */
const memberFor = (project: string) =>
  project === 'mobile' ? 'member.link1@test.local' : 'member.link2@test.local';

test('member edits the Hero: auto-saves within 2 s, survives a reload @smoke', async ({ page }, info) => {
  await logIn(page, memberFor(info.project.name), FIXTURE_PASSWORD);
  await page.goto('/app/page');
  await page.getByRole('link', { name: /Hero/ }).click();
  await expect(page).toHaveURL('/app/page/hero');
  const designation = `Founder ${Date.now().toString(36)}`;
  await page.getByLabel('Designation').fill(designation);
  await expect(page.getByRole('status').filter({ hasText: /^Saved$/ })).toBeVisible({ timeout: 4_000 });
  await page.reload();
  await expect(page.getByLabel('Designation')).toHaveValue(designation);
});

test('member adds a product or service @smoke', async ({ page }, info) => {
  await logIn(page, memberFor(info.project.name), FIXTURE_PASSWORD);
  await page.goto('/app/page/services');
  const title = `Consulting ${Date.now().toString(36)}`;
  await page.getByRole('button', { name: 'Add product or service' }).click();
  const sheet = page.getByRole('dialog', { name: 'Add a product or service' });
  await sheet.getByLabel('Name').fill(title);
  await sheet.getByLabel('Price').fill('₹1,500 per hour');
  await sheet.getByRole('button', { name: 'Add to my page' }).click();
  const list = page.getByRole('list', { name: 'Products and services' });
  await expect(list).toContainText(title);
  await expect(list).toContainText('₹1,500 per hour');
  const noScroll = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  expect(noScroll).toBe(true);
});

test('About text: a pasted <script> is not stored @smoke', async ({ page }, info) => {
  await logIn(page, memberFor(info.project.name), FIXTURE_PASSWORD);
  await page.goto('/app/page/about_business');
  const box = page.getByRole('textbox', { name: 'About the business' });
  await box.click();
  await box.evaluate((el) => {
    el.innerHTML = '<p>We design homes<script>alert(1)<\/script> <b>since 1998</b></p>';
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await expect(page.getByRole('status').filter({ hasText: /^Saved$/ })).toBeVisible({ timeout: 4_000 });
  const [row] = await sqlRows<{ about: string }>(
    `SELECT p.about_business AS about FROM profiles p JOIN members m ON m.id = p.member_id JOIN users u ON u.id = m.user_id
      WHERE u.email = ? AND p.state = 'draft'`,
    [memberFor(info.project.name)],
  );
  expect(row?.about).toContain('<strong>since 1998</strong>');
  expect(row?.about).not.toMatch(/script|alert/);
});

test('LT edits a member’s page under the banner; the edit is audited @smoke', async ({ page }, info) => {
  const email = memberFor(info.project.name);
  const [m] = await sqlRows<{ id: number; name: string }>(
    'SELECT m.id, u.name FROM members m JOIN users u ON u.id = m.user_id WHERE u.email = ?',
    [email],
  );
  await logIn(page, 'president@test.local', FIXTURE_PASSWORD);
  await page.goto(`/lt/members/${m?.id}`);
  await page.getByRole('link', { name: 'Edit page' }).click();
  await expect(page.getByRole('note')).toHaveText(`Editing ${m?.name} as President`);
  await page.getByRole('link', { name: /Hero/ }).click();
  await expect(page.getByRole('note')).toBeVisible();
  const tagline = `Tagline by the LT ${Date.now().toString(36)}`;
  await page.getByLabel('Tagline').fill(tagline);
  await expect(page.getByRole('status').filter({ hasText: /^Saved$/ })).toBeVisible({ timeout: 4_000 });
  const audit = await sqlRows<{ n: number }>(
    "SELECT COUNT(*) AS n FROM audit_logs WHERE action = 'profile.section_edited' AND target_id = ? AND JSON_EXTRACT(`after`, '$.tagline') = ?",
    [String(m?.id), tagline],
  );
  expect(Number(audit[0]?.n)).toBe(1);
});
