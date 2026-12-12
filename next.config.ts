import type { NextConfig } from 'next';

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
