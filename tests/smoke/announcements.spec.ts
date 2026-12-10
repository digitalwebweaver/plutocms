import { expect, test } from '@playwright/test';
import { FIXTURE_PASSWORD } from '../fixtures/users';
import { logIn, waitForMail } from './helpers';

/** 4D smoke: LT sends an announcement (email on) → member sees it in the app and gets the email. */
test('LT announcement reaches members in the app and by email @smoke', async ({ browser }, info) => {
  const title = `Chapter notice ${info.project.name} ${Date.now().toString(36)}`;
  const since = new Date();
  const lt = await (await browser.newContext()).newPage();
  await logIn(lt, 'president@test.local', FIXTURE_PASSWORD);
  await lt.goto('/lt/announcements');
  await lt.getByLabel('Title').fill(title);
  await lt.getByLabel('Message').fill('This week we meet on Thursday at 7:30 am.');
  await lt.getByRole('checkbox', { name: /^Email/ }).check();
  await lt.getByRole('button', { name: 'Send to all active members' }).click();
  await expect(lt.getByText(/^Sent to \d+ members?\.$/)).toBeVisible();
  await expect(lt.getByRole('list', { name: 'Sent announcements' })).toContainText(title);

  const mail = await waitForMail('member.published@test.local', since, title, 20_000);
  expect(mail.Text).toContain('This week we meet on Thursday at 7:30 am.');

  const member = await (await browser.newContext()).newPage();
  await logIn(member, 'member.published@test.local', FIXTURE_PASSWORD);
  await member.goto('/app/notifications');
  await expect(member.getByRole('list', { name: 'Notifications' })).toContainText(title);
  await expect(member.getByRole('switch', { name: /Announcement emails/ })).toBeChecked();
});
