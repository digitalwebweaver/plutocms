import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

/** Integration tests against a real database (XAMPP MariaDB locally, MySQL 8 in CI). */
export default defineConfig({
  // tsconfig.json keeps "jsx": "preserve" for Next.js; tests compile JSX (email templates) themselves.
  oxc: { jsx: { runtime: 'automatic' } },
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      'server-only': fileURLToPath(new URL('./tests/stubs/server-only.ts', import.meta.url)),
    },
  },
  test: {
    include: ['tests/integration/**/*.test.ts'],
    environment: 'node',
    globalSetup: ['tests/integration/setup.ts'],
    fileParallelism: false,
    testTimeout: 30_000,
    hookTimeout: 60_000,
  },
});
