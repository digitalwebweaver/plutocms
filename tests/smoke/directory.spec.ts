import { expect, test } from '@playwright/test';

/** 5B smoke: directory, category + city page, member page links, search and its per-IP limit. */
test('directory lists public members only; category pages and member links work @smoke', async ({
  page,
  request,
}) => {
  await page.goto('/chapter-members');
  const cards = page.getByRole('list', { name: 'Members' });
  await expect(cards).toContainText('Bytenap Networks');
  await expect(cards).toContainText('Luxor Hospital');
  await expect(cards).not.toContainText('J K Enterprise'); // suspended

  await page.getByPlaceholder('Search name, business or category').fill('Bytenap');
  await expect(page.getByText(/^Showing 1 of \d+ members$/)).toBeVisible();
  await expect(cards.getByRole('listitem')).toHaveCount(1);

  await page
    .getByRole('navigation', { name: 'Categories' })
    .getByRole('link', { name: /Technology/ })
    .click();
  await expect(page).toHaveURL(/\/chapter-members\/technology$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Technology' })).toBeVisible();

  const city = await request.get('/chapter-members/technology-vadodara');
  expect(city.status()).toBe(200);
  expect(await city.text()).toContain('Bytenap Networks');
  expect((await request.get('/chapter-members/trade-supply')).status()).toBe(404); // only a suspended member
  const old = await request.get('/directory', { maxRedirects: 0 });
  expect(old.status()).toBe(301);
  expect(old.headers().location).toMatch(/\/chapter-members$/);
  // Earlier addresses forward to the old site's indexed ones (owner, 2026-12-12).
  for (const [from, to] of <[string, string][]>[
    ['/members', '/chapter-members'],
    ['/members/technology', '/chapter-members/technology'],
    ['/about', '/about-us'],
    ['/contact', '/contact-us'],
    ['/leadership', '/leadership-team'],
    ['/member/2', '/gridz-design-studio'],
    ['/member/1', '/chapter-members'],
    ['/event/3', '/events'],
  ]) {
    const res = await request.get(from, { maxRedirects: 0 });
    expect(res.status(), from).toBe(301);
    expect(new URL(res.headers().location ?? '', 'http://x').pathname).toBe(to);
  }

  await page.goto('/bytenap-networks');
  const crumbs = page.getByRole('navigation', { name: 'Breadcrumb' });
  // Phones show "Members / Name" only; the category link stays in the markup.
  await expect(crumbs.getByRole('link', { name: 'Technology', includeHidden: true })).toHaveAttribute(
    'href',
    '/chapter-members/technology',
  );
  const others = page.getByRole('region', { name: /^(More in|Other members)/ });
  await expect(others.getByRole('link', { name: /Luxor Hospital/ })).toBeVisible();
  expect(await others.getByRole('listitem').count()).toBeLessThanOrEqual(6);
  await expect(others).not.toContainText('J K Enterprise');
});

test('search is limited per IP @smoke', async ({ request }, info) => {
  test.skip(info.project.name !== 'desktop', 'one run is enough');
  const headers = { 'x-forwarded-for': `10.252.${Date.now() % 250}.7` };
  const codes: number[] = [];
  for (let i = 0; i < 65; i++)
    codes.push((await request.get('/api/members/search?q=net', { headers })).status());
  expect(codes.slice(0, 60).every((c) => c === 200)).toBe(true);
  expect(codes.at(-1)).toBe(429);
});
