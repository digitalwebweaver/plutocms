// pnpm db:check: fails if the Drizzle schema has changes with no migration (CLAUDE.md rule 2).
// Generates into a throwaway copy of drizzle/ and checks whether a new migration would appear.
// Note: drizzle-kit needs a *relative* --out path and can exit 0 on errors, so both are guarded here.
import { spawnSync } from 'node:child_process';
import { cpSync, readdirSync, rmSync } from 'node:fs';

const TMP = '.drizzle-check'; // relative, inside the repo (gitignored)
const sqlFiles = (dir) => readdirSync(dir).filter((f) => f.endsWith('.sql'));

function kit(args) {
  const r = spawnSync('pnpm', ['exec', 'drizzle-kit', ...args], { encoding: 'utf8', shell: true });
  const out = `${r.stdout ?? ''}${r.stderr ?? ''}`;
  if (r.status !== 0 || /\berror\b|ENOENT/i.test(out)) {
    console.error(out);
    throw new Error(`drizzle-kit ${args[0]} failed`);
  }
  return out;
}

let failed = false;
try {
  kit(['check', '--dialect=mysql', '--out=./drizzle']);
  rmSync(TMP, { recursive: true, force: true });
  cpSync('drizzle', TMP, { recursive: true });
  const before = sqlFiles(TMP).length;
  kit(['generate', '--dialect=mysql', '--schema=./src/db/schema/index.ts', `--out=./${TMP}`, '--name=drift']);
  const after = sqlFiles(TMP).length;
  if (after > before) {
    console.error('✗ Schema drift: src/db/schema has changes without a migration. Run `pnpm db:generate`.');
    failed = true;
  } else {
    console.log('✓ Schema and migrations are in sync.');
  }
} catch (e) {
  console.error(`✗ ${e.message}`);
  failed = true;
} finally {
  rmSync(TMP, { recursive: true, force: true });
}
process.exitCode = failed ? 1 : 0;
