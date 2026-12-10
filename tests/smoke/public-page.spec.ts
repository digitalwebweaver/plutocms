import { expect, test } from '@playwright/test';
import { FIXTURE_PASSWORD } from '../fixtures/users';
import { logIn, sqlRows } from './helpers';

/** 3G smoke: the public member page, vCard, QR, share images, tracking, hidden members, private fields. */

const SLUG = 'bytenap-networks'; // member.published, seeded as published

test.beforeAll(async () => {
  // One public and one hidden phone on the live page (before the first request caches it).
  await sqlRows(
    `UPDATE profiles p JOIN members m ON m.id = p.member_id SET p.contact = ?, p.about_business = ?, p.address = ?
      WHERE m.slug = ? AND p.state = 'published'`,
    [
      JSON.stringify({
        phones: [
          { number: '+919824012345', public: true, whatsapp: true },
          { number: '+919999988888', public: false },
        ],
        email: 'private@bytenap.in',
        emailPublic: false,
      }),
      '<p>Bytenap Networks builds reliable office networks and Wi-Fi for businesses across Vadodara.</p>',
      JSON.stringify({ line1: '4 Race Course Road', city: 'Vadodara' }),
      SLUG,
    ],
  );
});

test('seeded member page: 200, e-card on phones, site layout on desktop, no console errors @smoke', async ({
  page,
}, info) => {
  const errors: string[] = [];
  page.on('console', (m) => m.type() === 'error' && !m.text().includes('/media/') && errors.push(m.text()));
  const res = await page.goto(`/${SLUG}`);
  expect(res?.status()).toBe(200);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Ankit Parikh');
  if (info.project.name === 'mobile') {
    await expect(page.getByRole('link', { name: 'Enquire', exact: true }).last()).toBeVisible(); // thumb bar
    // Concept A: on phones the contact card scrolls with the page (sticky only beside the content on desktop).
    await expect(page.getByRole('complementary', { name: 'Contact Ankit' })).toHaveCSS('position', 'static');
  } else {
    await expect(page.getByRole('navigation', { name: 'Page sections' })).toBeVisible();
    const card = page.getByRole('complementary', { name: 'Contact Ankit' });
    await expect(card).toHaveCSS('position', 'sticky');
    await expect(card.getByRole('link', { name: 'Save contact' })).toBeVisible();
  }
  const noScroll = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  expect(noScroll).toBe(true);
  expect(errors).toEqual([]);
});

test('HTML works without JS and never contains private fields (FR-MSHIP-004, FR-SITE-016) @smoke', async ({
  request,
}) => {
  const res = await request.get(`/${SLUG}`);
  const html = await res.text();
  expect(html).toContain('Bytenap Networks');
  expect(html).toContain('reliable office networks');
  expect(html).toContain('4 Race Course Road');
  expect(html).toContain('+919824012345');
  for (const secret of [
    '9999988888',
    'private@bytenap.in',
    'registered_on',
    'registeredOn',
    'expires_on',
    'expiresOn',
    'membership_status',
  ])
    expect(html).not.toContain(secret);
  const [m] = await sqlRows<{ expires: string }>(
    "SELECT DATE_FORMAT(expires_on, '%Y-%m-%d') AS expires FROM members WHERE slug = ?",
    [SLUG],
  );
  if (m?.expires) expect(html).not.toContain(m.expires);
  expect(html).toContain('<link rel="canonical"');
  expect(html).toMatch(/<meta property="og:title"/);
});

test('vCard, QR and share images @smoke', async ({ request }) => {
  const [m] = await sqlRows<{ id: number }>('SELECT id FROM members WHERE slug = ?', [SLUG]);
  const vcf = await request.get(`/api/vcard/${m?.id}`);
  expect(vcf.headers()['content-type']).toContain('text/vcard');
  const card = await vcf.text();
  expect(card).toMatch(/^BEGIN:VCARD\r\nVERSION:3\.0\r\n/);
  expect(card).toContain('FN:Ankit Parikh');
  expect(card).not.toContain('9999988888');
  expect((await request.get(`/api/qr/${m?.id}`)).headers()['content-type']).toBe('image/svg+xml');
  expect((await request.get(`/api/qr/${m?.id}?format=png`)).headers()['content-type']).toBe('image/png');
  const story = await request.get(`/api/share-image/${m?.id}?size=story`);
  expect(story.headers()['content-type']).toBe('image/png');
  expect((await story.body()).length).toBeGreaterThan(10_000);
});

test('a tap is tracked @smoke', async ({ page }) => {
  const [m] = await sqlRows<{ id: number }>('SELECT id FROM members WHERE slug = ?', [SLUG]);
  const count = async () =>
    Number(
      (
        await sqlRows<{ n: number }>(
          "SELECT COUNT(*) AS n FROM page_events WHERE member_id = ? AND type = 'view'",
          [m?.id ?? 0],
        )
      )[0]?.n,
    );
  const before = await count();
  await page.goto(`/${SLUG}`);
  await expect.poll(count, { timeout: 5_000 }).toBeGreaterThan(before);
});

test('suspended member’s page → not available (404, noindex); unknown slug too @smoke', async ({
  request,
}) => {
  const hidden = await request.get('/jk-enterprise');
  expect(hidden.status()).toBe(404);
  const html = await hidden.text();
  expect(html).toContain('This page isn’t available');
  expect(html).toContain('noindex');
  expect((await request.get('/no-such-member-here')).status()).toBe(404);
});

test('member opens Share: QR code and share images load @smoke', async ({ page }) => {
  await logIn(page, 'member.published@test.local', FIXTURE_PASSWORD);
  await page.goto('/app/share');
  await expect(page.getByRole('img', { name: /QR code for/ })).toBeVisible();
  await expect(page.getByRole('img', { name: 'Share image, Post (1080×1080)' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Copy' })).toBeVisible();
});
