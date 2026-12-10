import { expect, test } from '@playwright/test';
import { FIXTURE_PASSWORD } from '../fixtures/users';
import { logIn, sqlRows, waitForMail } from './helpers';

/** 4A smoke: visitor sends an enquiry → member sees it in the inbox and marks it contacted; limits. */
const SLUG = 'bytenap-networks'; // member.published

test('visitor sends an enquiry; it appears in the member’s inbox @smoke', async ({ page, browser }, info) => {
  const name = `Visitor ${info.project.name} ${Date.now().toString(36)}`;
  await page.goto(`/${SLUG}#enquire`);
  const formEl = page.getByRole('form', { name: /Send .* an enquiry/ });
  await formEl.getByLabel('Your name').fill(name);
  await formEl.getByLabel('Phone').fill(`98${String(Date.now()).slice(-8)}`);
  await formEl.getByLabel('Message').fill('Please call me about networking for our new office.');
  await page.waitForTimeout(3100); // minimum fill time (bots submit instantly)
  const since = new Date();
  await formEl.getByRole('button', { name: 'Send enquiry' }).click();
  await expect(page.getByText('Enquiry sent')).toBeVisible();

  // FR-NOTIF-002: the worker emails the member (Mailpit) within 10 s, HTML + plain text.
  const mail = await waitForMail('member.published@test.local', since, `New enquiry from ${name}`, 10_000);
  for (const s of [
    name,
    'Please call me about networking for our new office.',
    `/${SLUG}`,
    '/app/enquiries/',
  ])
    expect(mail.Text).toContain(s);
  expect(mail.HTML).toContain('https://wa.me/');
  expect(mail.HTML).toContain('Reply on WhatsApp');

  const member = await (await browser.newContext()).newPage();
  await logIn(member, 'member.published@test.local', FIXTURE_PASSWORD);
  await member.goto('/app/enquiries');
  await member.getByRole('link', { name: new RegExp(name) }).click();
  await expect(member.getByRole('heading', { name, level: 1 })).toBeVisible();
  await expect(member.getByRole('link', { name: 'WhatsApp' })).toBeVisible();
  await member.getByRole('radio', { name: 'Contacted' }).click();
  await expect
    .poll(
      async () =>
        (await sqlRows<{ status: string }>('SELECT status FROM enquiries WHERE name = ?', [name]))[0]?.status,
    )
    .toBe('contacted');

  // Another member can't open it.
  const [row] = await sqlRows<{ id: number }>('SELECT id FROM enquiries WHERE name = ?', [name]);
  const other = await (await browser.newContext()).newPage();
  await logIn(
    other,
    info.project.name === 'mobile' ? 'member.link1@test.local' : 'member.link2@test.local',
    FIXTURE_PASSWORD,
  );
  expect((await other.goto(`/app/enquiries/${row?.id}`))?.status()).toBe(403);
});

test('6th enquiry from one network within an hour → 429; honeypot dropped silently @smoke', async ({
  request,
}, info) => {
  const [m] = await sqlRows<{ id: number }>('SELECT id FROM members WHERE slug = ?', [SLUG]);
  const headers = {
    'x-forwarded-for': `10.250.${info.project.name === 'mobile' ? 1 : 2}.${Date.now() % 250}`,
  };
  const body = (i: number) => ({
    memberId: m?.id,
    name: `Limit test ${i}`,
    phone: `97${String(Date.now() + i).slice(-8)}`,
    message: 'Testing the hourly limit.',
    startedAt: Date.now() - 10_000,
  });
  for (let i = 0; i < 5; i++)
    expect((await request.post('/api/enquiries', { data: body(i), headers })).status()).toBe(201);
  expect((await request.post('/api/enquiries', { data: body(5), headers })).status()).toBe(429);

  const spam = await request.post('/api/enquiries', {
    data: { ...body(9), name: `Spam ${Date.now()}`, website: 'http://spam.example' },
    headers: { 'x-forwarded-for': `10.251.${Date.now() % 250}.9` },
  });
  expect(spam.status()).toBe(201);
  expect(await sqlRows('SELECT id FROM enquiries WHERE name LIKE ?', ['Spam %'])).toHaveLength(0);
});
