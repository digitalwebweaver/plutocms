import { expect, test } from '@playwright/test';
import { FIXTURE_PASSWORD } from '../fixtures/users';
import { logIn, waitForMail } from './helpers';

/** 5C smoke: visitor requests a seat on /visit → LT email in Mailpit → LT assigns and updates it; members get 403. */
test('visit request reaches the LT inbox and email @smoke', async ({ browser, page }, info) => {
  const name = `Guest ${info.project.name} ${Date.now().toString(36)}`;
  const since = new Date();
  await page.goto('/visit');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  const form = page.getByRole('form', { name: 'Request a seat' });
  await form.getByLabel('Full name').fill(name);
  await form.getByLabel('Phone').fill(`97${String(Date.now()).slice(-8)}`);
  await form.getByLabel(/^Business/).fill('Guest Caterers');
  await page.waitForTimeout(3100); // forms filled faster than 3 s are treated as bots
  await form.getByRole('button', { name: 'Request a seat' }).click();
  await expect(page.getByRole('status')).toContainText('Thank you');

  const mail = await waitForMail('president@test.local', since, `New visit request from ${name}`, 20_000);
  expect(mail.Text).toContain('Guest Caterers');

  const lt = await (await browser.newContext()).newPage();
  await logIn(lt, 'president@test.local', FIXTURE_PASSWORD);
  await lt.goto('/lt');
  await lt
    .getByRole('main')
    .getByRole('link', { name: /Visitors/ })
    .click();
  await lt
    .getByRole('list', { name: 'Visitor requests' })
    .getByRole('link', { name: new RegExp(name) })
    .click();
  const followUp = lt.getByRole('form', { name: 'Follow-up' });
  await followUp.getByLabel('Assigned to').selectOption({ label: 'Test Secretary · Secretary' });
  await followUp.getByLabel('Status').selectOption('contacted');
  await followUp.getByLabel(/Notes/).fill('Called, coming on Thursday.');
  await followUp.getByRole('button', { name: 'Save' }).click();
  await expect(lt.getByText('Saved', { exact: true })).toBeVisible();
  await lt.goto('/lt/visitors');
  const row = lt
    .getByRole('list', { name: 'Visitor requests' })
    .getByRole('link', { name: new RegExp(name) });
  await expect(row).toContainText('With Test Secretary');
  await expect(row).toContainText('Contacted');
});

test('join page sends a join request; members get 403 on the inbox @smoke', async ({ page }) => {
  await page.goto('/join');
  const form = page.getByRole('form', { name: 'Apply to join' });
  await form.getByLabel('Full name').fill('Joining Person');
  await form.getByLabel('Phone').fill(`96${String(Date.now()).slice(-8)}`);
  await form.getByLabel(/Tell us about your business/).fill('We install rooftop solar.');
  await page.waitForTimeout(3100);
  await form.getByRole('button', { name: 'Apply to join' }).click();
  await expect(page.getByRole('status')).toContainText('Thank you');

  await logIn(page, 'member.published@test.local', FIXTURE_PASSWORD);
  const res = await page.goto('/lt/visitors');
  expect(res?.status()).toBe(403);
});
