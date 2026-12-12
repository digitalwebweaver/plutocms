import { expect, test } from '@playwright/test';
import { FIXTURE_PASSWORD } from '../fixtures/users';
import { logIn, uniqueEmail } from './helpers';

/** Owner request 2026-12-12: grouped admin navigation, member setup tracker, shareable invite links. */

test('Super Admin finds every area: grouped sidebar on desktop, More tab on phones @smoke', async ({
  page,
}, info) => {
  await logIn(page, 'admin@test.local', FIXTURE_PASSWORD);
  if (info.project.name === 'desktop') {
    const side = page.locator('[data-chrome="sidebar"]');
    for (const heading of ['People', 'Chapter', 'Reports', 'Site'])
      await expect(side.getByText(heading, { exact: true })).toBeVisible();
    await side.getByRole('link', { name: 'Members', exact: true }).click();
    await page.waitForURL('**/lt/members');
    await expect(side.getByRole('link', { name: 'Members', exact: true })).toHaveAttribute(
      'aria-current',
      'page',
    );
  } else {
    const bar = page.locator('[data-chrome="tabbar"]');
    await bar.getByRole('link', { name: 'More' }).click();
    await page.waitForURL('**/lt/more');
    await expect(page.getByRole('link', { name: /Activity log/ })).toBeVisible();
    await page.getByRole('link', { name: /Teams/ }).click();
    await page.waitForURL('**/lt/teams');
    await expect(bar.getByRole('link', { name: 'More' })).toHaveAttribute('aria-current', 'page');
  }
});

test('Members setup filter and a shareable invite link for a member who hasn’t joined @smoke', async ({
  page,
}) => {
  await logIn(page, 'president@test.local', FIXTURE_PASSWORD);
  // A new member, invite not emailed: shows as "Not joined yet".
  const email = uniqueEmail('invlink');
  await page.goto('/lt/members/new');
  await page.getByLabel('Full name').fill('Link Member');
  await page.getByLabel('Business name').fill('Link Co');
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Email the invite now').uncheck();
  await page.getByRole('button', { name: 'Add member' }).click();
  await page.waitForURL(/\/lt\/members\/\d+\?created=1/);

  await page.goto(`/lt/members?setup=not_joined&q=${encodeURIComponent(email)}`);
  // One row per member: a table on desktop, a card list on phones.
  const row = page.locator(':is(tr, li):visible', { hasText: 'Link Member' });
  await expect(row.getByText('Not joined yet')).toBeVisible();
  await row.getByRole('button', { name: 'Invite link' }).click();

  const dialog = page.getByRole('dialog', { name: /Invite link for Link Member/ });
  const url = await dialog.getByLabel('Invite link').inputValue();
  expect(url).toMatch(/\/invite\/[\w-]{20,}$/);
  await expect(dialog.getByRole('link', { name: 'Send on WhatsApp' })).toHaveAttribute(
    'href',
    /^https:\/\/wa\.me\/\?text=.*%2Finvite%2F/,
  );

  // The link works: it opens the set-password screen.
  await page.goto(new URL(url).pathname);
  await expect(page.getByLabel('New password')).toBeVisible();
});
