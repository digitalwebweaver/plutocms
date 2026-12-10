/**
 * Titles and descriptions from the Super Admin's patterns (FR-SEO-002, Settings → SEO).
 * A pattern is split at its separators (" — ", " | ", " · ", ", ", ": ", ". "); a part whose placeholder is
 * empty is left out with its separator, so a member without a category never gets "— in Vadodara".
 * Titles fit in 60 characters by dropping trailing parts, then shortening at a word; descriptions in 160.
 */
export type SeoVars = Record<string, string | null | undefined>;

const SEP = /(\s[—|·–-]\s|,\s|:\s|\.\s)/;
const PLACEHOLDER = /\{(\w+)\}/g;

/** Parts of a filled pattern: [separator before it, text]. Parts with an empty placeholder are dropped. */
function parts(pattern: string, vars: SeoVars) {
  const tokens = pattern.split(SEP);
  const out: [string, string][] = [];
  for (let i = 0; i < tokens.length; i += 2) {
    const part = tokens[i] ?? '';
    const before = i > 0 ? (tokens[i - 1] ?? '') : '';
    const keys = [...part.matchAll(PLACEHOLDER)].map((m) => m[1] ?? '');
    if (keys.some((k) => !vars[k]?.trim())) continue;
    const text = part.replace(PLACEHOLDER, (_, k: string) => (vars[k] ?? '').trim()).trim();
    if (text) out.push([before, text]);
  }
  return out;
}

const join = (p: [string, string][]) => p.map(([sep, t], i) => (i ? sep : '') + t).join('');

/** Cut at a word boundary and add "…" when the text is longer than `max`. */
export function clip(text: string, max: number) {
  const t = text.replace(/\s+/g, ' ').trim();
  if (t.length <= max) return t;
  return `${t
    .slice(0, max - 1)
    .replace(/[\s,.;:—|-]+\S*$/, '')
    .replace(/[\s,.;:—|-]+$/, '')}…`;
}

/** Fill a pattern; ends with "." only if the pattern did. */
export function fillPattern(pattern: string, vars: SeoVars) {
  const text = join(parts(pattern, vars));
  return /\.\s*$/.test(pattern) && text && !/[.!?…]$/.test(text) ? `${text}.` : text;
}

/** ≤ 60 characters: drop trailing parts (chapter, then city…) before shortening the first. */
export function fitTitle(pattern: string, vars: SeoVars, max = 60) {
  const p = parts(pattern, vars);
  while (p.length > 1 && join(p).length > max) p.pop();
  return clip(join(p), max);
}

/** ≤ 160 characters, cut at a word. */
export const fitDescription = (text: string, max = 160) => clip(text, max);

/** Plain text from the sanitised rich text the editor stores. */
export const plainText = (html: string | null | undefined) =>
  (html ?? '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
