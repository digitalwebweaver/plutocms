import { describe, expect, it } from 'vitest';
import { smokeRoutes } from '../smoke/routes';

describe('smoke routes', () => {
  it('covers the role entry points required by 0A', () => {
    const paths = smokeRoutes.map((r) => r.path);
    expect(paths).toEqual(expect.arrayContaining(['/', '/login', '/app', '/lt', '/admin']));
    expect(new Set(paths).size).toBe(paths.length);
  });
});
