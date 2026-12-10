import type { MetadataRoute } from 'next';

/** Installable app (FR-APP-001, plan/11 §2). Opens on the member Home; LT and Super Admin land on their area. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/app',
    name: 'LVB Pluto',
    short_name: 'LVB Pluto',
    description: 'Manage your LVB Pluto member page, enquiries and membership.',
    start_url: '/app',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#F3F8FB',
    theme_color: '#0B4A6B',
    lang: 'en-IN',
    categories: ['business', 'productivity'],
    icons: [
      { src: '/pwa/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/pwa/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/pwa/maskable-192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
      { src: '/pwa/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
