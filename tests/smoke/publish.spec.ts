import { expect, test } from '@playwright/test';
import { FIXTURE_PASSWORD } from '../fixtures/users';
import { fillRequired, freshMember, logIn, sqlRows } from './helpers';

/** 3E smoke: missing sections block publish; a complete page publishes (version saved); preview renders. */

test('missing sections → “Go to section” list, nothing published @smoke', async ({ page, baseURL }) => {
  test.slow(); // creating a fresh member runs the invite CLI
  await freshMember(page, baseURL ?? '', 'publish-empty', FIXTURE_PASSWORD);
  await page.goto('/app/page');
  await page.getByRole('button', { name: 'Publish my page' }).click();
  const sheet = page.getByRole('dialog', { name: 'A few things before you publish' });
  await expect(sheet).toBeVisible();
  await expect(sheet.getByRole('link', { name: 'Go to section' }).first()).toBeVisible();
  await sheet.getByRole('link', { name: 'Go to section' }).first().click();
  await expect(page).toHaveURL(/\/app\/page\/hero$/);
});

test('complete page publishes: live, version saved; first publish needs LT approval @smoke', async ({
  page,
}, info) => {
  const email = info.project.name === 'mobile' ? 'member.link1@test.local' : 'member.link2@test.local';
  const id = await fillRequired(email);

  // First publish (never published) → LT approval (setting on by default).
  await sqlRows('UPDATE members SET published_at = NULL WHERE id = ?', [id]);
  await sqlRows("DELETE FROM approvals WHERE member_id = ? AND type = 'first_publish'", [id]);
  await logIn(page, email, FIXTURE_PASSWORD);
  await page.goto('/app/page');
  await page.getByRole('button', { name: 'Publish my page' }).click();
  await expect(page.getByText('Sent to the LT for approval.')).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText('Waiting for LT approval').first()).toBeVisible();

  // Already live (approved before) → publishing goes live at once, with a version.
  await sqlRows('UPDATE members SET published_at = NOW() WHERE id = ?', [id]);
  const [before] = await sqlRows<{ n: number }>(
    'SELECT COUNT(*) AS n FROM profile_versions WHERE member_id = ?',
    [id],
  );
  const designation = `Founder ${Date.now().toString(36)}`;
  await sqlRows("UPDATE profiles SET designation = ? WHERE member_id = ? AND state = 'draft'", [
    designation,
    id,
  ]);
  await page.reload();
  await page.getByRole('button', { name: /^Publish (my page|changes)$/ }).click();
  await expect(page.getByText('Your page is live.')).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText('Live, up to date')).toBeVisible();
  const [after] = await sqlRows<{ n: number }>(
    'SELECT COUNT(*) AS n FROM profile_versions WHERE member_id = ?',
    [id],
  );
  expect(Number(after?.n)).toBe(Math.min(10, Number(before?.n) + 1));
  const [pub] = await sqlRows<{ designation: string }>(
    "SELECT designation FROM profiles WHERE member_id = ? AND state = 'published'",
    [id],
  );
  expect(pub?.designation).toBe(designation);
});

test('preview shows the draft in a phone frame and a desktop frame @smoke', async ({ page }, info) => {
  const email = info.project.name === 'mobile' ? 'member.link1@test.local' : 'member.link2@test.local';
  await fillRequired(email);
  await logIn(page, email, FIXTURE_PASSWORD);
  await page.goto('/app/page/preview');
  const frame = page.frameLocator('iframe');
  await expect(frame.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(frame.getByText('Calm, practical homes').first()).toBeVisible();
  await page.getByRole('radio', { name: 'Desktop' }).click();
  await expect(page.frameLocator('iframe').getByRole('navigation', { name: 'Page sections' })).toBeVisible();
});

test('the draft preview is private @smoke', async ({ request }) => {
  const res = await request.get('/preview/1', { maxRedirects: 0 });
  expect([302, 303, 307]).toContain(res.status());
});
