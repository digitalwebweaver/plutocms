import { expect, test } from '@playwright/test';

/** 0D smoke: health endpoint and security headers (plan/08 step 2, NFR-SEC-009). */
test('GET /api/health → 200 with db and redis ok @smoke', async ({ request }) => {
  const res = await request.get('/api/health');
  expect(res.status()).toBe(200);
  expect(await res.json()).toEqual({ status: 'ok', db: 'ok', redis: 'ok' });
  expect(res.headers()['cache-control']).toBe('no-store');
});

for (const path of ['/', '/app']) {
  test(`${path} sends security headers @smoke`, async ({ request }) => {
    const h = (await request.get(path)).headers();
    expect(h['content-security-policy']).toContain("frame-ancestors 'none'");
    expect(h['content-security-policy']).toContain("object-src 'none'");
    expect(h['x-content-type-options']).toBe('nosniff');
    expect(h['referrer-policy']).toBe('strict-origin-when-cross-origin');
    expect(h['x-powered-by']).toBeUndefined();
  });
}

test('logged-in routes use a per-request nonce @smoke', async ({ request }) => {
  const nonce = async () =>
    /'nonce-([^']+)'/.exec((await request.get('/app')).headers()['content-security-policy'] ?? '')?.[1];
  const [a, b] = [await nonce(), await nonce()];
  expect(a).toBeTruthy();
  expect(a).not.toBe(b);
});
