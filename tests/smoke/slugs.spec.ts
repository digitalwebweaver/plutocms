import { expect, test } from '@playwright/test';
import { FIXTURE_PASSWORD } from '../fixtures/users';
import { fillRequired, freshMember, logIn, sqlRows } from './helpers';

/** 3F smoke: member requests an address → LT approves in the queue → /<slug> serves the page; /m/<id> forwards. */
test('request an address, LT approves, the page resolves @smoke', async ({ browser, baseURL }, info) => {
  test.slow(); // creating a fresh member runs the invite CLI
  // Its own member: publish.spec edits the link fixtures in parallel.
  const member = await (await browser.newContext()).newPage();
  const email = await freshMember(member, baseURL ?? '', 'slug', FIXTURE_PASSWORD);
  const id = await fillRequired(email);
  // Make sure the page is live (publish is covered by publish.spec).
  await sqlRows('UPDATE members SET published_at = NOW(), slug = NULL WHERE id = ?', [id]);
  await sqlRows("DELETE FROM approvals WHERE member_id = ? AND type = 'slug'", [id]);
  await sqlRows('DELETE FROM slug_history WHERE member_id = ?', [id]);
  await member.goto('/app/page');
  await member.getByRole('button', { name: /^Publish (my page|changes)$/ }).click();
  await expect(member.getByText('Your page is live.')).toBeVisible({ timeout: 15_000 });

  const slug = `smoke-${info.project.name}-${Date.now().toString(36)}`;
  await member.goto('/app/profile/slug');
  await member.getByLabel('Your page address').fill(slug);
  await expect(member.getByText('Available')).toBeVisible();
  await member.getByRole('button', { name: 'Request this address' }).click();
  await expect(member.getByText('Sent to the LT for approval.')).toBeVisible();
  await expect(member.getByText('Waiting for LT approval')).toBeVisible();

  // Reserved word check, live.
  await member.getByLabel('Your page address').fill('admin');
  await expect(member.getByText('That address is reserved for the chapter site.')).toBeVisible();

  const lt = await (await browser.newContext()).newPage();
  await logIn(lt, 'president@test.local', FIXTURE_PASSWORD);
  await lt.goto('/lt/approvals');
  const card = lt
    .locator('div', { has: lt.getByText(`/${slug}`, { exact: false }) })
    .filter({ has: lt.getByRole('button', { name: 'Approve' }) })
    .last();
  await card.getByRole('button', { name: 'Approve' }).click();
  await expect(lt.getByText('Approved.')).toBeVisible();

  const res = await lt.request.get(`/${slug}`);
  expect(res.status()).toBe(200);
  expect(await res.text()).toContain('Calm, practical homes');
  const short = await lt.request.get(`/m/${id}`, { maxRedirects: 0 });
  expect([302, 307]).toContain(short.status());
  expect(short.headers()['location']).toMatch(new RegExp(`/${slug}$`));
});
