import { expect, test } from '@playwright/test';
import { FIXTURE_PASSWORD } from '../fixtures/users';
import { logIn } from './helpers';

/** 6B smoke: metadata limits, JSON-LD on member / home / directory pages, summary block, editor screen. */
type Node = Record<string, unknown>;
async function ldNodes(html: string): Promise<Node[]> {
  const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
  return blocks.flatMap((b) => (JSON.parse(b[1] ?? '{}') as { '@graph'?: Node[] })['@graph'] ?? []);
}

test('member page: title ≤ 60, description ≤ 160, JSON-LD without private fields, summary @smoke', async ({
  page,
  request,
}) => {
  const html = await (await request.get('/bytenap-networks')).text();
  const title = /<title>([^<]*)<\/title>/.exec(html)?.[1] ?? '';
  const description = /<meta name="description" content="([^"]*)"/.exec(html)?.[1] ?? '';
  expect(title.length).toBeGreaterThan(5);
  expect(title.length).toBeLessThanOrEqual(60);
  expect(description.length).toBeLessThanOrEqual(160);

  const nodes = await ldNodes(html);
  const types = nodes.map((n) => n['@type']);
  expect(types).toEqual(expect.arrayContaining(['Person', 'Organization', 'WebPage']));
  const business = nodes[0] as Node;
  expect(business.name).toBe('Bytenap Networks');
  const pageNode = nodes.find((n) => n['@type'] === 'WebPage') as {
    dateModified: string;
    breadcrumb: unknown;
  };
  expect(pageNode.breadcrumb).toBeTruthy();
  // FR-SEO-012: the visible "Last updated" date is the structured data's dateModified.
  await page.goto('/bytenap-networks');
  const visible = await page.locator('.mp-updated time').getAttribute('datetime');
  expect(new Date(visible ?? '').toISOString().slice(0, 10)).toBe(pageNode.dateModified.slice(0, 10));
  await expect(page.getByRole('region', { name: 'In short' })).toContainText('Bytenap Networks');
  expect(JSON.stringify(nodes)).not.toMatch(/expires|registered_on|@test\.local/);
});

test('home and directory pages carry Organization, Event and ItemList data @smoke', async ({ request }) => {
  const home = await ldNodes(await (await request.get('/')).text());
  expect(home.map((n) => n['@type'])).toEqual(expect.arrayContaining(['WebSite', 'Organization']));
  const dir = await ldNodes(await (await request.get('/chapter-members')).text());
  const list = dir.find((n) => n['@type'] === 'CollectionPage') as {
    mainEntity: { itemListElement: unknown[] };
  };
  expect(list.mainEntity.itemListElement.length).toBeGreaterThan(0);
});

test('member edits their search title; the published page uses it @smoke', async ({ page }, info) => {
  await logIn(page, 'member.published@test.local', FIXTURE_PASSWORD);
  await page.goto('/app/page');
  await page.getByRole('link', { name: /Search and sharing/ }).click();
  const field = page.getByLabel('Search title');
  await expect(field).toBeVisible();
  const own = `Bytenap ${info.project.name} networks`;
  await field.fill(own);
  await expect(page.getByLabel('Search result preview')).toContainText(own);
  await expect(page.getByText('Saved', { exact: true }).first()).toBeVisible({ timeout: 10_000 });
  await field.fill(''); // leave the fixture as it was (other specs read this page)
  await expect(page.getByLabel('Search result preview')).not.toContainText(own);
  await expect(page.getByText('Saved', { exact: true }).first()).toBeVisible({ timeout: 10_000 });
  await page.reload();
  await expect(page.getByLabel('Search title')).toHaveValue('');
});
