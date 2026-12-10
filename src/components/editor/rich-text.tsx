'use client';

import { useEffect, useRef } from 'react';
import { Icon } from '@/components/ui/icon';
import { cn } from '@/lib/cn';

const TOOLS = [
  { cmd: 'bold', label: 'Bold', text: 'B', className: 'font-extrabold' },
  { cmd: 'italic', label: 'Italic', text: 'I', className: 'italic font-serif' },
  { cmd: 'insertUnorderedList', label: 'Bulleted list', icon: 'list' as const },
  { cmd: 'insertOrderedList', label: 'Numbered list', text: '1.', className: 'font-bold' },
  { cmd: 'createLink', label: 'Link', icon: 'link' as const },
];

/**
 * Small rich text box (bold, italic, lists, links). Paste is plain text, so nothing foreign comes in;
 * the server sanitises again with an allow-list (sanitize-html), which is what's trusted.
 */
export function RichText({
  id,
  value,
  onChange,
  label,
  invalid,
}: {
  id: string;
  value: string;
  onChange: (html: string) => void;
  label: string;
  invalid?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  // Set the HTML once; afterwards the element owns its content (re-setting would move the caret).
  useEffect(() => {
    if (ref.current && !ref.current.innerHTML) ref.current.innerHTML = value;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- initial value only
  }, []);

  const run = (cmd: string) => {
    ref.current?.focus();
    if (cmd === 'createLink') {
      const href = window.prompt('Link address (https://…)');
      if (!href || !/^(https?:\/\/|mailto:|tel:)/.test(href)) return;
      document.execCommand(cmd, false, href);
    } else document.execCommand(cmd);
    onChange(ref.current?.innerHTML ?? '');
  };

  return (
    <div
      className={cn(
        'overflow-hidden rounded-input border bg-tint transition-[border-color,box-shadow] focus-within:border-brand-2 focus-within:bg-surface focus-within:shadow-focus',
        invalid ? 'border-danger shadow-error' : 'border-line-strong',
      )}
    >
      <div
        role="toolbar"
        aria-label={`${label} formatting`}
        className="flex gap-1 border-b border-line bg-surface px-2 py-1.5"
      >
        {TOOLS.map((t) => (
          <button
            key={t.cmd}
            type="button"
            aria-label={t.label}
            title={t.label}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => run(t.cmd)}
            className={cn(
              'inline-flex size-9 items-center justify-center rounded-chip text-[15px] text-ink hover:bg-tint',
              t.className,
            )}
          >
            {t.icon ? <Icon name={t.icon} /> : t.text}
          </button>
        ))}
      </div>
      <div
        ref={ref}
        id={id}
        role="textbox"
        aria-multiline="true"
        aria-label={label}
        contentEditable
        suppressContentEditableWarning
        onInput={(e) => onChange(e.currentTarget.innerHTML)}
        onPaste={(e) => {
          e.preventDefault();
          document.execCommand('insertText', false, e.clipboardData.getData('text/plain'));
        }}
        className="min-h-36 px-3.5 py-3 text-base text-ink outline-none [&_a]:text-brand [&_a]:underline [&_ol]:list-decimal [&_ol]:pl-6 [&_p]:mb-2 [&_ul]:list-disc [&_ul]:pl-6"
      />
    </div>
  );
}
