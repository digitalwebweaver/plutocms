import { expect, test } from '@playwright/test';
import { FIXTURE_PASSWORD } from '../fixtures/users';
import { logIn, sqlRows } from './helpers';

/** 2D smoke: create a team, add a lead, see the badge; a team role grants no LT access. */
test('LT creates a team and adds a lead; badge shows on the team and member page @smoke', async ({
  page,
}) => {
  await logIn(page, 'president@test.local', FIXTURE_PASSWORD);
  await page.goto('/lt/teams');
  await expect(page.getByRole('heading', { name: 'Visitor Host' })).toBeVisible();
  const name = `Smoke Team ${Date.now().toString(36)}`;
  await page.getByLabel('New team').fill(name);
  await page.getByRole('button', { name: 'Add team' }).click();
  const card = page.getByRole('listitem').filter({ has: page.getByRole('heading', { name }) });
  await card.getByRole('link', { name: 'Manage' }).click();
  await expect(page.getByRole('heading', { name, level: 1 })).toBeVisible();

  await page.getByRole('button', { name: 'Add person' }).click();
  const sheet = page.getByRole('dialog');
  await sheet.getByLabel('Member').selectOption({ label: 'Irfan Pathan · Pixelbird' });
  await sheet.getByRole('radio', { name: 'Lead' }).click();
  await expect(sheet.getByLabel('Badge title')).toHaveValue(`${name} Lead`);
  await sheet.getByRole('button', { name: 'Add to the team' }).click();
  await expect(page.getByRole('list', { name: 'Serving now' })).toContainText('Irfan Pathan');

  const [m] = await sqlRows<{ id: number }>(
    "SELECT m.id FROM members m JOIN users u ON u.id = m.user_id WHERE u.email = 'member.draft@test.local'",
  );
  await page.goto(`/lt/members/${m?.id}?tab=teams`);
  await expect(page.getByRole('list', { name: 'Current roles' })).toContainText(`${name} Lead`);
  const noScroll = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  expect(noScroll).toBe(true);
});

test('a member with a team role still gets 403 on LT pages @smoke', async ({ page }) => {
  await sqlRows(
    `INSERT INTO team_assignments (team_id, member_id, position, display_title, starts_on, ends_on)
     SELECT t.id, m.id, 'lead', 'Visitor Host Lead', CURDATE() - INTERVAL 1 DAY, CURDATE() + INTERVAL 30 DAY
       FROM chapter_teams t, members m JOIN users u ON u.id = m.user_id
      WHERE t.name = 'Visitor Host' AND u.email = 'member.published@test.local'`,
  );
  await logIn(page, 'member.published@test.local', FIXTURE_PASSWORD);
  // /lt/visitors joins this list when it exists (5D); the rule itself is covered in tests/integration/teams.test.ts.
  for (const path of ['/lt/teams', '/lt/members', '/lt/membership'])
    expect((await page.goto(path))?.status()).toBe(403);
});
