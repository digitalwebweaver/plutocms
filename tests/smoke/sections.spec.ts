import { expect, test } from '@playwright/test';
import { FIXTURE_PASSWORD } from '../fixtures/users';
import { logIn, sqlRows } from './helpers';

/** 3D smoke: reorder sections (persisted), toggle an optional one, add a testimonial (pending) and an FAQ. */
const memberFor = (project: string) =>
  project === 'mobile' ? 'member.link1@test.local' : 'member.link2@test.local';

async function order(email: string) {
  const rows = await sqlRows<{ type: string; visible: number }>(
    `SELECT s.type, s.visible FROM profile_sections s JOIN profiles p ON p.id = s.profile_id
       JOIN members m ON m.id = p.member_id JOIN users u ON u.id = m.user_id
      WHERE u.email = ? AND p.state = 'draft' ORDER BY s.position, s.id`,
    [email],
  );
  return rows;
}

test('reorder with the keyboard handle persists; Hero stays first; Gallery switches on @smoke', async ({
  page,
}, info) => {
  const email = memberFor(info.project.name);
  await logIn(page, email, FIXTURE_PASSWORD);
  await page.goto('/app/page');
  const list = page.getByRole('list', { name: 'Page sections' });
  await expect(list).toBeVisible();
  await expect(page.getByRole('button', { name: 'Reorder Hero' })).toHaveCount(0);

  const before = (await order(email)).map((r) => r.type);
  const first = before[0] ?? '';
  const second = before[1] ?? '';
  const titleOf = (t: string) =>
    ({ quick_actions: 'Quick actions', about_business: 'About the business' })[t] ?? t;
  await page.getByRole('button', { name: `Reorder ${titleOf(first)}` }).press('ArrowDown');
  await expect
    .poll(async () => (await order(email)).map((r) => r.type).slice(0, 2), { timeout: 5_000 })
    .toEqual([second, first]);
  await page.reload();
  await expect(list.locator('li').first()).toContainText(titleOf(second));
  // Put it back for the next run.
  await page.getByRole('button', { name: `Reorder ${titleOf(first)}` }).press('ArrowUp');
  await expect.poll(async () => (await order(email)).map((r) => r.type)[0], { timeout: 5_000 }).toBe(first);

  const gallery = page.getByRole('switch', { name: 'Show Gallery on my page' });
  const wasOn = await gallery.isChecked();
  await gallery.click();
  await expect
    .poll(async () => !!(await order(email)).find((r) => r.type === 'gallery')?.visible, { timeout: 5_000 })
    .toBe(!wasOn);
});

test('testimonial is saved as pending; FAQ auto-saves @smoke', async ({ page }, info) => {
  const email = memberFor(info.project.name);
  await logIn(page, email, FIXTURE_PASSWORD);
  await page.goto('/app/page/testimonials');
  await page.getByRole('button', { name: 'Add a testimonial' }).click();
  const sheet = page.getByRole('dialog', { name: 'Add a testimonial' });
  const quote = `Great work on our office, ${Date.now().toString(36)}`;
  await sheet.getByLabel('What they said').fill(quote);
  await sheet.getByLabel('Their name').fill('Rakesh Mehta');
  await sheet.getByRole('button', { name: 'Save for approval' }).click();
  const item = page.getByRole('list', { name: 'Testimonials' }).locator('li', { hasText: quote });
  await expect(item).toContainText('Waiting for LT approval');
  const [t] = await sqlRows<{ status: string }>('SELECT status FROM testimonials WHERE quote = ?', [quote]);
  expect(t?.status).toBe('pending');

  await page.goto('/app/page/faq');
  await page.getByRole('button', { name: 'Add a question' }).click();
  await page.getByLabel('Question 1').fill('Do you work outside Vadodara?');
  await page.getByLabel('Answer').first().fill('Yes, anywhere in Gujarat.');
  await expect(page.getByRole('status').filter({ hasText: /^Saved$/ })).toBeVisible({ timeout: 6_000 });
});
