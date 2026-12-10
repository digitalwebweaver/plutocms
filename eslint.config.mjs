import { FlatCompat } from '@eslint/eslintrc';
import tseslint from 'typescript-eslint';

const compat = new FlatCompat({ baseDirectory: import.meta.dirname });

export default tseslint.config(
  {
    ignores: [
      '.github/modernize/**',
      '.tools/**',
      '.data/**',
      '.next/**',
      '.next-smoke/**',
      '.next-lhci/**',
      '.next-uat*/**',
      '.lighthouseci/**',
      'node_modules/**',
      'html/**',
      'playwright-report/**',
      'test-results/**',
      'next-env.d.ts',
    ],
  },
  ...compat.extends('next/core-web-vitals', 'next/typescript'),
  ...tseslint.configs.strict,
  // Emails are standalone HTML documents, not Next.js pages: they need a real <head>.
  { files: ['src/emails/**'], rules: { '@next/next/no-head-element': 'off' } },
);
