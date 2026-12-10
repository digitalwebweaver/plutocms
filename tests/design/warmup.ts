/** Dev server compiles on first request; compile the gallery pages before the tests open them. */
export default async function warmup() {
  const base = process.env.BASE_URL ?? 'http://localhost:3101';
  for (const path of ['/dev/design', '/dev/design/shell']) await fetch(base + path);
}
