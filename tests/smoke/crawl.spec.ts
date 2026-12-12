import { expect, test } from '@playwright/test';

/** 6C smoke: robots.txt, sitemap.xml, llms.txt, IndexNow key, internal revalidate endpoint (FR-SEO-010–014). */

test('robots.txt closes private areas and points to the sitemap @smoke', async ({ request }) => {
  const res = await request.get('/robots.txt');
  expect(res.status()).toBe(200);
  const txt = await res.text();
  for (const p of ['/app', '/lt', '/admin', '/api', '/invite']) expect(txt).toContain(`Disallow: ${p}`);
  expect(txt).toMatch(/Sitemap: http:\/\/localhost:\d+\/sitemap\.xml/);
  // AI crawlers are allowed by default (Settings → SEO).
  expect(txt).not.toContain('GPTBot');
});

test('sitemap lists public pages and published members only, with lastmod @smoke', async ({ request }) => {
  const xml = await (await request.get('/sitemap.xml')).text();
  expect(xml).toContain('<loc>http://localhost:3100/chapter-members</loc>');
  expect(xml).toMatch(/<loc>http:\/\/localhost:3100\/bytenap-networks<\/loc>\s*<lastmod>[^<]+<\/lastmod>/);
  expect(xml).toContain('/chapter-members/technology</loc>');
  // The suspended fixture member (jk-enterprise) and draft pages never appear.
  expect(xml).not.toContain('jk-enterprise');
  expect(xml).not.toMatch(/\/(app|lt|admin)\b/);
});

test('llms.txt lists the chapter and its members; hidden ones are left out @smoke', async ({ request }) => {
  const res = await request.get('/llms.txt');
  expect(res.status()).toBe(200);
  expect(res.headers()['content-type']).toContain('text/plain');
  const txt = await res.text();
  expect(txt).toMatch(/^# /);
  expect(txt).toContain('/bytenap-networks)');
  expect(txt).not.toContain('jk-enterprise');
});

test('IndexNow key is off until configured; the internal revalidate endpoint needs its token @smoke', async ({
  request,
}) => {
  expect((await request.get('/indexnow-key.txt')).status()).toBe(404);
  const res = await request.post('/api/internal/revalidate', { data: { tags: ['directory'] } });
  expect(res.status()).toBe(403);
});
