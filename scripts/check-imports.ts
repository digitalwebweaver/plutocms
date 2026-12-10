/**
 * Services and scripts must stay importable outside Next.js (CLI, seeds, tests). A top-level import of a
 * `server-only` module (src/server/auth/index.ts, session.ts, chapter.ts) breaks them at runtime.
 * Run: pnpm check:imports
 */
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const dirs = ['src/server/services', 'src/server/settings'];
const files = [
  ...dirs.flatMap((d) =>
    readdirSync(d)
      .filter((f) => f.endsWith('.ts'))
      .map((f) => join(d, f)),
  ),
  'src/db/seed.ts',
];

let failed = 0;
for (const f of files) {
  try {
    await import(pathToFileURL(join(process.cwd(), f)).href);
  } catch (e) {
    failed++;
    console.error(`✗ ${f}: ${(e as Error).message.split('\n')[0]}`);
  }
}
if (failed) {
  console.error(
    `${failed} module(s) can't be imported outside Next.js (move server-only imports inside functions).`,
  );
  process.exit(1);
}
console.log(`✓ ${files.length} service modules import cleanly outside Next.js`);
process.exit(0);
