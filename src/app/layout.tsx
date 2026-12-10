import type { Metadata, Viewport } from 'next';
import { Plus_Jakarta_Sans } from 'next/font/google';
import type { ReactNode } from 'react';

const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  display: 'swap',
  variable: '--font-jakarta',
});

/** iOS launch screens from scripts/pwa-assets.ts (points × device pixel ratio). */
const SPLASH: [number, number, number][] = [
  [1320, 2868, 3],
  [1206, 2622, 3],
  [1290, 2796, 3],
  [1179, 2556, 3],
  [1284, 2778, 3],
  [1170, 2532, 3],
  [1125, 2436, 3],
  [828, 1792, 2],
  [750, 1334, 2],
];

export const metadata: Metadata = {
  title: { default: 'LVB Pluto', template: '%s · LVB Pluto' },
  applicationName: 'LVB Pluto',
  icons: { icon: '/pwa/icon-192.png', apple: '/pwa/apple-touch-icon.png' },
  appleWebApp: {
    capable: true,
    title: 'LVB Pluto',
    statusBarStyle: 'default',
    startupImage: SPLASH.map(([w, h, dpr]) => ({
      url: `/pwa/splash-${w}x${h}.png`,
      media: `(device-width: ${w / dpr}px) and (device-height: ${h / dpr}px) and (-webkit-device-pixel-ratio: ${dpr}) and (orientation: portrait)`,
    })),
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  // On-screen keyboard shrinks the layout, so sticky save bars stay above it (plan/11 §2).
  interactiveWidget: 'resizes-content',
  themeColor: '#0B4A6B',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={jakarta.variable}>
      <body>{children}</body>
    </html>
  );
}
