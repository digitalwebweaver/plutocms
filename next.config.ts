import type { NextConfig } from 'next';

/** Old site /member/<id> → member slug here, matched by name on 2026-12-12 (the other old ids are former members). */
const OLD_MEMBER_PAGES: Record<number, string> = {
  2: 'gridz-design-studio',
  6: 'meetsun-renewable-technology',
  7: 'jupiter-wealth',
  8: 'pixelbird',
  11: 'lalabhai-jewellers',
  14: 'craftnest',
  19: 'sri-financial-services',
  22: 'hs-fincorp',
  24: 'murti-construction-and-interior',
  25: 'the-beauty-town',
  29: 'cherish-events-by-meghna',
  35: 'digital-webweaver',
};

const nextConfig: NextConfig = {
  output: 'standalone',
  // Smoke builds use their own folder so a running `next dev` (same .next) can't corrupt them.
  distDir: process.env.NEXT_DIST_DIR || '.next',
  typedRoutes: true,
  poweredByHeader: false,
  // Content-block photos (chapter home, events, gallery) still live on the old site (D71): resized and
  // converted to WebP by Next's optimizer (src/lib/img.ts) instead of downloaded full size.
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: 'lvbpluto.com' },
      { protocol: 'https', hostname: 'www.lvbpluto.com' },
    ],
    // AVIF first (20–30% smaller than WebP); browsers without it get WebP.
    formats: ['image/avif', 'image/webp'],
    minimumCacheTTL: 86_400,
  },
  devIndicators: false,
  // Public pages keep the old site's indexed addresses (owner, 2026-12-12); earlier ones forward with a 301
  // (not Next's default 308), as FR-CHAP-003 asks.
  redirects: async () => [
    { source: '/directory', destination: '/chapter-members', statusCode: 301 },
    { source: '/members', destination: '/chapter-members', statusCode: 301 },
    { source: '/members/:listing', destination: '/chapter-members/:listing', statusCode: 301 },
    { source: '/about', destination: '/about-us', statusCode: 301 },
    { source: '/contact', destination: '/contact-us', statusCode: 301 },
    { source: '/leadership', destination: '/leadership-team', statusCode: 301 },
    // The old site's numbered pages (indexed by Google): members still in the chapter go to their page
    // (a later slug change is handled by slug history); everyone else and every event to the list.
    ...Object.entries(OLD_MEMBER_PAGES).map(([id, slug]) => ({
      source: `/member/${id}`,
      destination: `/${slug}`,
      statusCode: 301 as const,
    })),
    { source: '/member/:id', destination: '/chapter-members', statusCode: 301 },
    { source: '/event/:id', destination: '/events', statusCode: 301 },
  ],
  // forbidden() → app/forbidden.tsx with HTTP 403 (FR-AUTH-008)
  experimental: {
    authInterrupts: true,
    // Roster uploads (2B) are up to 2 MB; the default is 1 MB.
    serverActions: { bodySizeLimit: '3mb' },
    // Requests pass through middleware, which buffers bodies up to this size: PDFs are up to 20 MB (3B).
    middlewareClientMaxBodySize: '21mb',
  },
};

export default nextConfig;
