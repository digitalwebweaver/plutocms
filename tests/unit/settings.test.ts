/** 6A: email copy renderer, sealed secrets, settings schemas (FR-NOTIF-012, FR-SET, D77). */
import { render } from '@react-email/render';
import { describe, expect, it } from 'vitest';
import { CopyEmail, fillSubject, placeholdersIn } from '../../src/emails/copy-email';
import { emailTemplateDefaults } from '../../src/emails/template-defaults';
import { open, seal } from '../../src/lib/secret-box';
import { settingDefaults } from '../../src/server/settings/defaults';
import { groupDef, groupSchema, SETTING_GROUPS } from '../../src/server/settings/groups';

const html = (md: string, vars: Record<string, string | string[] | null>) =>
  render(CopyEmail({ preview: 'p', md, vars }));

describe('email copy', () => {
  it('renders heading, bold, list, quote, small print and a button', async () => {
    const out = await html(
      '# Hello {{name}}\n\n**Bold** text\n\n- one\n- two\n\n> quoted\n\n[Open]({{link}})\n\n~ small',
      { name: 'Meghna', link: 'https://example.com/a' },
    );
    expect(out).toContain('Hello <!-- -->Meghna');
    expect(out).toContain('<strong>Bold</strong>');
    expect(out).toContain('<li style="margin:0 0 4px">one</li>');
    expect(out).toContain('quoted');
    expect(out).toContain('href="https://example.com/a"');
    expect(out).toContain('font-size:13px');
  });

  it('inserts values as plain text: no links or formatting smuggled in through a form', async () => {
    const out = await html('> {{message}}', { message: '**win** [click](https://evil.example) <b>x</b>' });
    expect(out).not.toContain('href="https://evil.example"');
    expect(out).not.toContain('<strong>win');
    expect(out).toContain('&lt;b&gt;x&lt;/b&gt;');
  });

  it('drops links that are not http(s), mailto or tel, and blocks whose placeholders are empty', async () => {
    const out = await html('[Bad](javascript:alert(1))\n\nReply: {{replyLink}}\n\nkept', { replyLink: '' });
    expect(out).not.toContain('javascript:');
    expect(out).not.toContain('Reply:');
    expect(out).toContain('kept');
  });

  it('a list value alone on a line becomes a bullet list', async () => {
    const out = await html('{{details}}', { details: ['Phone: 1', 'Email: a@b.c'] });
    expect(out).toMatch(/<ul[^>]*><li[^>]*>Phone: 1<\/li><li[^>]*>Email: a@b.c<\/li><\/ul>/);
  });

  it('subjects are filled and single-line; placeholders are listed', () => {
    expect(fillSubject('New {{kind}}\nrequest from {{name}}', { kind: 'visit', name: 'A' })).toBe(
      'New visit request from A',
    );
    expect(placeholdersIn('{{a}} {{b}} {{a}}')).toEqual(['a', 'b']);
  });

  it('every default template uses only its own placeholders', () => {
    for (const t of emailTemplateDefaults) {
      const known = new Set(['chapter', ...Object.keys(t.vars)]);
      const used = placeholdersIn(`${t.subject} ${t.preview} ${t.bodyMd}`);
      expect(
        used.filter((u) => !known.has(u)),
        t.key,
      ).toEqual([]);
    }
  });
});

describe('sealed secrets', () => {
  it('round-trips, never stores the plain text, and fails closed when tampered with', () => {
    process.env.BETTER_AUTH_SECRET ??= 'x'.repeat(40);
    const s = seal('smtp-pass-123');
    expect(s).not.toContain('smtp-pass-123');
    expect(open(s)).toBe('smtp-pass-123');
    expect(seal('a')).not.toBe(seal('a')); // fresh IV each time
    expect(open(`${s.slice(0, -2)}AA`)).toBe('');
    expect(open('plain')).toBe('');
  });
});

describe('settings schemas', () => {
  it('every field is a real setting with a default', () => {
    for (const g of SETTING_GROUPS)
      for (const f of g.fields)
        expect(f.key in (settingDefaults[g.id] as object), `${g.id}.${f.key}`).toBe(true);
  });

  it('the defaults pass their own schema', () => {
    for (const g of SETTING_GROUPS) {
      const d = settingDefaults[g.id] as Record<string, unknown>;
      const values = Object.fromEntries(g.fields.map((f) => [f.key, d[f.key]]));
      // General's chapter fields live on the chapter row; give them valid values.
      if (g.id === 'general') Object.assign(values, { chapterName: 'LVB Pluto', meetingTime: '7:30 AM' });
      expect(groupSchema(g).safeParse(values).success, g.id).toBe(true);
    }
  });

  it('rejects a negative gallery limit; normalises reminder days', () => {
    const page = groupDef('member_page');
    const membership = groupDef('membership');
    if (!page || !membership) throw new Error('missing group');
    const base = settingDefaults.member_page;
    const bad = groupSchema(page).safeParse({ ...base, galleryLimit: -1 });
    expect(bad.success).toBe(false);
    expect(bad.error?.issues[0]?.path).toEqual(['galleryLimit']);
    const ok = groupSchema(membership).parse({
      ...settingDefaults.membership,
      reminderDays: ['3', 15, 0, 15],
    });
    expect(ok.reminderDays).toEqual([15, 3, 0]);
  });
});
