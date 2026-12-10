'use client';

import { useEffect, useRef, useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { Field, Input, Textarea } from '@/components/ui/field';
import { Icon } from '@/components/ui/icon';
import { Dialog } from '@/components/ui/overlay';
import { toast } from '@/components/ui/toast';
import {
  previewTemplateAction,
  restoreTemplateAction,
  saveTemplateAction,
  sendTestTemplateAction,
} from '@/server/actions/settings';

type Copy = { subject: string; preview: string; bodyMd: string };

const SYNTAX = [
  ['# Heading', 'big heading'],
  ['**bold**', 'bold text'],
  ['[Button](link)', 'alone on a line: a button'],
  ['- item', 'list'],
  ['> text', 'quote box'],
  ['~ text', 'small print'],
  ['## {{code}}', 'large code'],
];

/**
 * Email template editor (FR-NOTIF-012): subject, inbox preview and text with placeholders; the preview
 * updates as you type (sample values); "Send test" mails the unsaved copy to you; Restore default.
 */
export function TemplateEditor({
  templateKey,
  initial,
  edited,
  vars,
  firstPreview,
}: {
  templateKey: string;
  initial: Copy;
  edited: boolean;
  vars: { key: string; label: string }[];
  firstPreview: { subject: string; html: string };
}) {
  const [copy, setCopy] = useState<Copy>(initial);
  const [preview, setPreview] = useState(firstPreview);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [confirmRestore, setConfirmRestore] = useState(false);
  const [pending, start] = useTransition();
  const body = useRef<HTMLTextAreaElement>(null);
  const first = useRef(true);

  // Debounced live preview.
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const t = setTimeout(async () => {
      const res = await previewTemplateAction(templateKey, copy);
      if ('html' in res) {
        setPreview(res);
        setErrors({});
      } else setErrors(res.fieldErrors ?? {});
    }, 500);
    return () => clearTimeout(t);
  }, [copy, templateKey]);

  const put = (k: keyof Copy, v: string) => setCopy((c) => ({ ...c, [k]: v }));

  /** Insert a placeholder where the cursor is in the text. */
  const insert = (token: string) => {
    const el = body.current;
    if (!el) return;
    const at = el.selectionStart ?? copy.bodyMd.length;
    const next = copy.bodyMd.slice(0, at) + token + copy.bodyMd.slice(el.selectionEnd ?? at);
    put('bodyMd', next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(at + token.length, at + token.length);
    });
  };

  const run = (
    fn: () => Promise<{
      ok?: boolean;
      error?: string;
      message?: string;
      fieldErrors?: Record<string, string>;
    }>,
    after?: () => void,
  ) =>
    start(async () => {
      const res = await fn();
      setErrors(res.fieldErrors ?? {});
      if (!res.ok) return toast(res.error ?? 'Something went wrong', 'error');
      toast(res.message ?? 'Done');
      after?.();
    });

  return (
    <div className="grid min-w-0 grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <form
        noValidate
        aria-label="Email template"
        className="flex min-w-0 flex-col gap-5"
        onSubmit={(e) => {
          e.preventDefault();
          run(() => saveTemplateAction(templateKey, copy));
        }}
      >
        <div className="flex flex-col gap-5 rounded-card border border-line bg-surface p-4 shadow-card sm:p-6">
          <Field id="tpl-subject" label="Subject" error={errors.subject}>
            <Input
              id="tpl-subject"
              invalid={!!errors.subject}
              value={copy.subject}
              onChange={(e) => put('subject', e.target.value)}
            />
          </Field>
          <Field
            id="tpl-preview"
            label="Inbox preview"
            hint="The grey line after the subject in most inboxes."
            error={errors.preview}
          >
            <Input
              id="tpl-preview"
              invalid={!!errors.preview}
              value={copy.preview}
              onChange={(e) => put('preview', e.target.value)}
            />
          </Field>
          <Field id="tpl-body" label="Email text" error={errors.bodyMd}>
            <Textarea
              id="tpl-body"
              ref={body}
              invalid={!!errors.bodyMd}
              rows={14}
              spellCheck
              className="font-mono text-[14px]"
              value={copy.bodyMd}
              onChange={(e) => put('bodyMd', e.target.value)}
            />
          </Field>
          <div className="flex flex-col gap-2">
            <p className="text-[13px] font-bold text-muted">Placeholders: tap to insert</p>
            <ul className="flex flex-wrap gap-1.5" aria-label="Placeholders">
              {[{ key: 'chapter', label: 'Chapter name' }, ...vars.filter((v) => v.key !== 'chapter')].map(
                (v) => (
                  <li key={v.key}>
                    <button
                      type="button"
                      title={v.label}
                      onClick={() => insert(`{{${v.key}}}`)}
                      className="rounded-full border border-line bg-tint px-2.5 py-1 font-mono text-[12.5px] text-brand hover:border-brand-2"
                    >
                      {`{{${v.key}}}`}
                    </button>
                  </li>
                ),
              )}
            </ul>
          </div>
          <details className="text-[13px] text-muted">
            <summary className="cursor-pointer font-bold text-brand">Formatting</summary>
            <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
              {SYNTAX.map(([code, what]) => (
                <div key={code} className="contents">
                  <dt className="font-mono text-ink">{code}</dt>
                  <dd>{what}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-2">
              Leave a blank line between paragraphs. Values people typed are shown as plain text.
            </p>
          </details>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" loading={pending} disabled={pending}>
            Save
          </Button>
          <Button
            variant="secondary"
            disabled={pending}
            onClick={() => run(() => sendTestTemplateAction(templateKey, copy))}
          >
            <Icon name="mail" /> Send me a test
          </Button>
          {edited && (
            <Button
              variant="ghost"
              className="sm:ml-auto"
              disabled={pending}
              onClick={() => setConfirmRestore(true)}
            >
              <Icon name="refresh" /> Restore default
            </Button>
          )}
        </div>
      </form>

      <section aria-label="Preview" className="flex min-w-0 flex-col gap-2 xl:sticky xl:top-20 xl:self-start">
        <p className="text-[13px] font-bold text-muted">Preview with sample details</p>
        <div className="overflow-hidden rounded-card border border-line bg-surface shadow-card">
          <p className="border-b border-line px-4 py-3 text-[14px] font-bold text-ink">{preview.subject}</p>
          {/* Sandboxed: no scripts, no same-origin access; the email is static HTML. */}
          <iframe
            title="Email preview"
            sandbox=""
            srcDoc={preview.html}
            className="h-[560px] w-full bg-[#F3F8FB]"
          />
        </div>
      </section>

      <Dialog
        open={confirmRestore}
        onClose={() => setConfirmRestore(false)}
        title="Restore the default email?"
        description="Your changes to this email are removed and it goes back to the original copy."
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmRestore(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              loading={pending}
              onClick={() =>
                run(
                  () => restoreTemplateAction(templateKey),
                  () => location.reload(),
                )
              }
            >
              Restore default
            </Button>
          </>
        }
      >
        <span />
      </Dialog>
    </div>
  );
}
