import { expect, test } from '@playwright/test';
import sharp from 'sharp';
import { FIXTURE_PASSWORD } from '../fixtures/users';
import { logIn } from './helpers';

/** 3B smoke: avatar upload (crop → alt text → upload), size and type checks, drafts private. */

const photo = () =>
  sharp({ create: { width: 1600, height: 1200, channels: 3, background: '#0b4a6b' } })
    .jpeg({ quality: 90 })
    .toBuffer();

test('member uploads a profile photo: crop, alt text required, saved and shown @smoke', async ({
  page,
  browser,
}) => {
  await logIn(page, 'member.published@test.local', FIXTURE_PASSWORD);
  await page.goto('/app/profile');
  await page.getByRole('button', { name: /(Add|Change) photo/ }).click();
  const sheet = page.getByRole('dialog', { name: 'Profile photo' });
  await sheet
    .getByLabel('Choose from gallery')
    .setInputFiles({ name: 'me.jpg', mimeType: 'image/jpeg', buffer: await photo() });

  await expect(page.getByRole('dialog', { name: 'Move and zoom' })).toBeVisible();
  await page.getByRole('slider').fill('1.5');
  await page.getByRole('button', { name: 'Next' }).click();

  const describe = page.getByRole('dialog', { name: 'Describe the photo' });
  const save = describe.getByRole('button', { name: 'Save photo' });
  await expect(save).toBeDisabled();
  await describe.getByLabel('It’s decorative').check();
  await expect(save).toBeEnabled();
  await describe.getByLabel('It’s decorative').uncheck();
  await describe.getByLabel('Description (alt text)').fill('Ankit Parikh at the Bytenap office');
  await save.click();

  // Re-encoding a phone photo takes a few seconds on a busy machine.
  await expect(page.getByText('Photo updated.')).toBeVisible({ timeout: 20_000 });
  const img = page.getByRole('img', { name: 'Ankit Parikh at the Bytenap office' });
  await expect(img).toBeVisible();
  const src = (await img.getAttribute('src')) ?? '';
  expect(src).toMatch(/^\/media\/m\/[0-9a-f-]{36}\/\d+\.webp$/);
  const res = await page.request.get(src);
  expect(res.status()).toBe(200);
  expect(res.headers()['content-type']).toBe('image/webp');

  // A draft image isn't visible to anyone else.
  const stranger = await browser.newContext();
  expect((await stranger.request.get(new URL(src, page.url()).toString())).status()).toBe(404);
  await stranger.close();
});

test('11 MB photo is refused in the browser and by the server; fake .jpg refused @smoke', async ({
  page,
}) => {
  await logIn(page, 'member.draft@test.local', FIXTURE_PASSWORD);
  await page.goto('/app/profile');
  await page.getByRole('button', { name: /(Add|Change) photo/ }).click();
  const big = Buffer.alloc(11 * 1024 * 1024);
  big.set([0xff, 0xd8, 0xff]);
  await page
    .getByLabel('Choose from gallery')
    .setInputFiles({ name: 'big.jpg', mimeType: 'image/jpeg', buffer: big });
  await expect(page.getByText('This photo is larger than 10 MB. Choose a smaller one.')).toBeVisible();

  const post = (buffer: Buffer, name: string) =>
    page.request.post('/api/media', {
      multipart: {
        file: { name, mimeType: 'image/jpeg', buffer },
        meta: JSON.stringify({ kind: 'avatar', alt: 'x' }),
      },
    });
  const tooBig = await post(big, 'big.jpg');
  // Status and body together, so a failure shows which check answered.
  expect({ status: tooBig.status(), body: await tooBig.text() }).toEqual({
    status: 422,
    body: JSON.stringify({ error: 'Images can be up to 10 MB.' }),
  });
  const fake = await post(Buffer.from('<html><script>alert(1)</script></html>'), 'cat.jpg');
  expect(fake.status()).toBe(422);
  expect((await fake.json()).error).toMatch(/^Unsupported file/);
});

test('uploading needs a session @smoke', async ({ request }) => {
  const res = await request.post('/api/media', {
    multipart: {
      file: { name: 'a.jpg', mimeType: 'image/jpeg', buffer: Buffer.from([0xff, 0xd8, 0xff]) },
      meta: '{}',
    },
  });
  expect(res.status()).toBe(401);
});
