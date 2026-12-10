/**
 * Performance budgets (6D, NFR-PERF-001–007): Lighthouse mobile (throttled) on the home page, the directory and
 * a member page. Run with `pnpm lhci` (scripts/lhci.sh builds and serves the site on :3102). CI enforces the
 * same budgets from Phase 8A.
 */
const base = process.env.LHCI_BASE ?? 'http://localhost:3102';
const member = process.env.LHCI_MEMBER ?? '/cherish-events-by-meghna';

module.exports = {
  ci: {
    collect: {
      url: [`${base}/`, `${base}/members`, `${base}${member}`],
      numberOfRuns: Number(process.env.LHCI_RUNS ?? 1),
      chromePath: process.env.CHROME_PATH,
      settings: {
        // Chrome's current headless mode, as PageSpeed Insights uses. The old mode (lhci's default) paints in
        // software on the main thread and reports seconds of phantom blocking time.
        chromeFlags: '--headless=new',
        // Lighthouse's default mobile profile: Moto G-class CPU (4× slower) and slow 4G.
        skipAudits: ['uses-http2'], // local server is HTTP/1.1; production sits behind an HTTP/2 proxy
      },
    },
    // Owner decision 2026-12-10 (D91/D92): hard gates for SEO, accessibility, best practices, layout shift and
    // the script budget everywhere; performance ≥ 90 is hard on /members and a warning on home and member
    // pages, whose official gate is PageSpeed Insights on the live server (Phase 8C).
    assert: {
      assertMatrix: [
        {
          matchingUrlPattern: '.*',
          assertions: {
            'categories:seo': ['error', { minScore: 1 }],
            'categories:accessibility': ['error', { minScore: 0.95 }],
            'categories:best-practices': ['error', { minScore: 0.95 }],
            'cumulative-layout-shift': ['error', { maxNumericValue: 0.1 }],
            // Framework (React + Next.js, ~103 KB) plus at most ~35 KB of our own code, compressed.
            'resource-summary:script:size': ['error', { maxNumericValue: 140 * 1024 }],
          },
        },
        {
          matchingUrlPattern: '/members$',
          assertions: { 'categories:performance': ['error', { minScore: 0.9 }] },
        },
        {
          matchingUrlPattern: '^(?!.*/members$).*',
          assertions: {
            'categories:performance': ['warn', { minScore: 0.9 }],
            'largest-contentful-paint': ['warn', { maxNumericValue: 2500 }],
          },
        },
      ],
    },
    upload: { target: 'filesystem', outputDir: '.lighthouseci/reports' },
  },
};
