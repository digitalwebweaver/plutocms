import type { CSSProperties, ReactNode } from 'react';
import { EmailButton, EmailLayout, email, h1, p, small } from './layout';

/**
 * Every email is the chapter layout + the Super Admin-editable copy (FR-NOTIF-012). The copy is a small,
 * email-safe Markdown:
 *   # Heading            ## Big code line (login codes)       ~ Small print
 *   **bold**             [Label](link) inline, or alone on a line → button
 *   - list item          > quote                              {{placeholder}}
 * Placeholder values are inserted as plain text AFTER parsing, so text someone typed into a form (an
 * enquiry message, a name) can never add links or formatting. A value that is a list (string[]) placed
 * alone on a line becomes a bullet list. Blocks whose placeholders are all empty are left out.
 */
export type CopyVars = Record<string, string | string[] | null | undefined>;

const VAR = /\{\{(\w+)\}\}/g;
const INLINE = /(\*\*[^*]+\*\*|\[[^\]]+\]\([^)\s]+\)|\{\{\w+\}\})/g;
const SAFE_HREF = /^(https?:|mailto:|tel:)/i;

const text = (v: CopyVars[string]) => (Array.isArray(v) ? v.join(', ') : (v ?? ''));
const fillPlain = (s: string, vars: CopyVars) => s.replace(VAR, (_, k: string) => text(vars[k]));

/** Placeholders used in a template (for the editor's checklist). */
export const placeholdersIn = (s: string) => [...new Set([...s.matchAll(VAR)].map((m) => m[1] ?? ''))];

function inline(s: string, vars: CopyVars, key = ''): ReactNode[] {
  return s.split(INLINE).flatMap((part, i): ReactNode[] => {
    if (!part) return [];
    const k = `${key}${i}`;
    if (part.startsWith('**')) return [<strong key={k}>{inline(part.slice(2, -2), vars, `${k}.`)}</strong>];
    const link = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(part);
    if (link) {
      const href = fillPlain(link[2] ?? '', vars);
      const label = inline(link[1] ?? '', vars, `${k}.`);
      return SAFE_HREF.test(href)
        ? [
            <a key={k} href={href} style={{ color: email.brand, fontWeight: 700 }}>
              {label}
            </a>,
          ]
        : label;
    }
    const v = /^\{\{(\w+)\}\}$/.exec(part);
    return [v ? text(vars[v[1] ?? '']) : part];
  });
}

/** True when the block has placeholders and every one of them is empty. */
const allEmpty = (block: string, vars: CopyVars) => {
  const keys = placeholdersIn(block);
  return keys.length > 0 && keys.every((k) => !text(vars[k]).trim());
};

const pre: CSSProperties = { whiteSpace: 'pre-line' };

export function renderCopy(md: string, vars: CopyVars): ReactNode[] {
  return md
    .replace(/\r\n/g, '\n')
    .split(/\n{2,}/)
    .map((b) => b.trim())
    .filter((b) => b && !allEmpty(b, vars))
    .map((b, i) => {
      const k = String(i);
      if (b.startsWith('# '))
        return (
          <h1 key={k} style={h1}>
            {inline(b.slice(2), vars, k)}
          </h1>
        );
      if (b.startsWith('## '))
        return (
          <p
            key={k}
            style={{
              margin: '8px 0 20px',
              fontSize: 34,
              fontWeight: 800,
              letterSpacing: '0.3em',
              color: email.brand,
              fontFamily: 'ui-monospace, Menlo, Consolas, monospace',
            }}
          >
            {inline(b.slice(3), vars, k)}
          </p>
        );
      if (b.startsWith('~ '))
        return (
          <p key={k} style={small}>
            {inline(b.slice(2), vars, k)}
          </p>
        );
      if (b.startsWith('> '))
        return (
          <p
            key={k}
            style={{
              ...p,
              ...pre,
              padding: '12px 14px',
              borderLeft: `3px solid ${email.line}`,
              background: '#F5F8FA',
            }}
          >
            {inline(b.replace(/^> ?/gm, ''), vars, k)}
          </p>
        );
      const lines = b.split('\n');
      const listVar = /^\{\{(\w+)\}\}$/.exec(b);
      const listValue = listVar ? vars[listVar[1] ?? ''] : undefined;
      if (Array.isArray(listValue) || lines.every((l) => l.startsWith('- '))) {
        const items = Array.isArray(listValue) ? listValue : lines.map((l) => l.slice(2));
        return (
          <ul key={k} style={{ ...p, paddingLeft: 20 }}>
            {items.map((it, j) => (
              <li key={j} style={{ margin: '0 0 4px' }}>
                {Array.isArray(listValue) ? it : inline(it, vars, `${k}.${j}`)}
              </li>
            ))}
          </ul>
        );
      }
      const button = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(b);
      if (button) {
        const href = fillPlain(button[2] ?? '', vars);
        if (!SAFE_HREF.test(href)) return null;
        return (
          <EmailButton key={k} href={href}>
            {fillPlain(button[1] ?? '', vars)}
          </EmailButton>
        );
      }
      return (
        <p key={k} style={{ ...p, ...pre }}>
          {inline(b, vars, k)}
        </p>
      );
    });
}

/** One email from its copy. `preview` is the inbox snippet. */
export function CopyEmail({ preview, md, vars }: { preview: string; md: string; vars: CopyVars }) {
  return <EmailLayout preview={fillPlain(preview, vars)}>{renderCopy(md, vars)}</EmailLayout>;
}

export const fillSubject = (s: string, vars: CopyVars) => fillPlain(s, vars).replace(/\s+/g, ' ').trim();
