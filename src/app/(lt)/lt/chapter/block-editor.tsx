'use client';

import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { Field as FieldBox, Input, Textarea } from '@/components/ui/field';
import { Icon } from '@/components/ui/icon';
import { toast } from '@/components/ui/toast';
import { saveHomeBlockAction } from '@/server/actions/chapter-home';
import type { BlockDef, Field } from '@/server/services/chapter-home';
import { PhotoField } from './photo-field';

type Row = Record<string, unknown>;
const blank = (fields: Field[]): Row =>
  Object.fromEntries(fields.map((f) => [f.key, f.type === 'list' ? [] : '']));

/** One collapsible card per block, driven by its field descriptors (FR-CHAP-002). */
export function BlockEditor({ def, initial }: { def: BlockDef; initial: Row }) {
  const [value, setValue] = useState<Row>(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [pending, start] = useTransition();
  const id = `blk-${def.key}`;

  function fields(list: Field[], row: Row, set: (r: Row) => void, path: string) {
    return list.map((f) => {
      const fid = `${id}-${path}${f.key}`;
      const err = errors[`${path}${f.key}`];
      if (f.type === 'list') {
        const items = (row[f.key] as Row[] | undefined) ?? [];
        const put = (next: Row[]) => set({ ...row, [f.key]: next });
        return (
          <fieldset key={f.key} className="flex flex-col gap-3">
            <legend className="mb-2 text-[13.5px] font-bold text-ink">{f.label}</legend>
            {items.map((it, i) => (
              <div key={i} className="flex flex-col gap-3 rounded-card border border-line bg-tint p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[13px] font-bold text-muted">
                    {f.item} {i + 1}
                  </span>
                  <div className="flex gap-1">
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={i === 0}
                      aria-label={`Move ${f.item} ${i + 1} up`}
                      onClick={() =>
                        put([...items.slice(0, i - 1), it, ...items.slice(i - 1, i), ...items.slice(i + 1)])
                      }
                    >
                      ↑
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label={`Remove ${f.item} ${i + 1}`}
                      onClick={() => put(items.filter((_, j) => j !== i))}
                    >
                      <Icon name="close" />
                    </Button>
                  </div>
                </div>
                {fields(
                  f.fields,
                  it,
                  (r) => put(items.map((x, j) => (j === i ? r : x))),
                  `${path}${f.key}.${i}.`,
                )}
              </div>
            ))}
            {items.length < f.max && (
              <Button
                size="sm"
                variant="secondary"
                className="self-start"
                onClick={() => put([...items, blank(f.fields)])}
              >
                <Icon name="plus" /> Add {f.item.toLowerCase()}
              </Button>
            )}
            {err && <p className="text-[13px] font-semibold text-danger">{err}</p>}
          </fieldset>
        );
      }
      const v = String(row[f.key] ?? '');
      const props = {
        id: fid,
        value: v,
        maxLength: f.max,
        invalid: !!err,
        onChange: (e: { target: { value: string } }) => set({ ...row, [f.key]: e.target.value }),
      };
      return (
        <FieldBox
          key={f.key}
          id={fid}
          label={f.label}
          hint={f.hint}
          error={err}
          optional={f.optional || f.type === 'url' || f.type === 'image'}
        >
          {f.type === 'image' ? (
            <PhotoField id={fid} value={v} invalid={!!err} onChange={(x) => set({ ...row, [f.key]: x })} />
          ) : f.type === 'textarea' ? (
            <Textarea {...props} className="min-h-24" />
          ) : (
            <Input {...props} type={f.type === 'url' ? 'url' : 'text'} />
          )}
        </FieldBox>
      );
    });
  }

  return (
    <details className="group rounded-card border border-line bg-surface shadow-card">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-4 sm:p-5">
        <span>
          <span className="block font-extrabold text-ink">{def.title}</span>
          <span className="block text-sm text-muted">{def.description}</span>
        </span>
        <Icon name="plus" className="shrink-0 text-muted transition-transform group-open:rotate-45" />
      </summary>
      <form
        aria-label={def.title}
        noValidate
        className="flex flex-col gap-4 border-t border-line p-4 sm:p-5"
        onSubmit={(e) => {
          e.preventDefault();
          start(async () => {
            const res = await saveHomeBlockAction(def.key, value);
            setErrors(res.fieldErrors ?? {});
            setError(res.error ?? '');
            if (res.ok) toast(`${def.title}: saved`);
          });
        }}
      >
        {fields(def.fields, value, setValue, '')}
        {error && (
          <p
            role="alert"
            className="rounded-input bg-danger-soft px-4 py-3 text-sm font-semibold text-danger"
          >
            {error}
          </p>
        )}
        <div className="flex gap-2">
          <Button type="submit" loading={pending}>
            Save
          </Button>
          <Button variant="ghost" onClick={() => (setValue(initial), setErrors({}), setError(''))}>
            Undo changes
          </Button>
        </div>
      </form>
    </details>
  );
}
