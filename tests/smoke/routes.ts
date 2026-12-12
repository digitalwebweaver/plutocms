/** Routes the smoke test visits against the production build. Extend per sub-phase (plan/08-testing.md). */
export const smokeRoutes: { path: string; status: number; finalPath?: string }[] = [
  { path: '/', status: 200 },
  { path: '/chapter-members', status: 200 },
  { path: '/chapter-members/technology-vadodara', status: 200 },
  { path: '/chapter-members/no-such-category', status: 404 },
  { path: '/visit', status: 200 },
  { path: '/join', status: 200 },
  { path: '/login', status: 200 },
  { path: '/privacy', status: 200 },
  { path: '/consent', status: 200, finalPath: '/login' },
  // Logged-in areas send guests to the login page (1A).
  { path: '/app', status: 200, finalPath: '/login' },
  { path: '/lt', status: 200, finalPath: '/login' },
  { path: '/admin', status: 200, finalPath: '/login' },
  { path: '/admin/settings/member_page', status: 200, finalPath: '/login' },
  { path: '/admin/settings/emails/enquiry', status: 200, finalPath: '/login' },
  // Dev-only design gallery must not exist in production (0B).
  { path: '/dev/design', status: 404 },
  { path: '/dev/design/shell', status: 404 },
  // Unknown page under a strict-CSP prefix still renders (dynamic 404 gets a nonce).
  { path: '/app/does-not-exist', status: 404 },
];
