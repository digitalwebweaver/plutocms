'use client';

import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { Checkbox, Switch } from '@/components/ui/controls';
import { Field, Input, Select, Textarea } from '@/components/ui/field';
import { Icon } from '@/components/ui/icon';
import { Dialog } from '@/components/ui/overlay';
import { toast } from '@/components/ui/toast';
import { restoreSettingsAction, saveSettingsAction, sendDeliveryTestAction } from '@/server/actions/settings';
import type { FieldDef, GroupDef } from '@/server/settings/groups';

type Values = Record<string, unknown>;

/** List-like fields are edited as text (one per line / comma separated) and sent as arrays. */
const toText = (f: FieldDef, v: unknown) =>
  Array.isArray(v) ? v.join(f.kind === 'numbers' ? ', ' : '\n') : String(v ?? '');
const fromText = (f: FieldDef, t: string) =>
  t
    .split(f.kind === 'numbers' ? /[,\s]+/ : /\n/)
    .map((s) => s.trim())
    .filter(Boolean);
const TEXTY = new Set(['list', 'emails', 'numbers']);

/**
 * One settings group (FR-SET, /admin/settings/[group]): fields from the group's definition, Save with
 * field errors, Restore defaults with confirmation. Settings → Email delivery adds "Send test email".
 */
export function SettingsForm({
  def,
  initial,
  secretsSet,
}: {
  def: Pick<GroupDef, 'id' | 'title' | 'fields'>;
  initial: Values;
  secretsSet: Record<string, boolean>;
}) {
  const [values, setValues] = useState<Values>(() =>
    Object.fromEntries(
      def.fields.map((f) => [f.key, TEXTY.has(f.kind) ? toText(f, initial[f.key]) : initial[f.key]]),
    ),
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [dirty, setDirty] = useState(false);
  const [confirmRestore, setConfirmRestore] = useState(false);
  const [pending, start] = useTransition();
  const set = (k: string, v: unknown) => {
    setValues((s) => ({ ...s, [k]: v }));
    setDirty(true);
  };
  const id = (k: string) => `set-${def.id}-${k}`;

  const payload = () =>
    Object.fromEntries(
      def.fields.map((f) => [
        f.key,
        TEXTY.has(f.kind) ? fromText(f, String(values[f.key] ?? '')) : values[f.key],
      ]),
    );

  const save = () =>
    start(async () => {
      const res = await saveSettingsAction(def.id, payload());
      setErrors(res.fieldErrors ?? {});
      if (!res.ok) return toast(res.error ?? 'Could not save', 'error');
      setDirty(false);
      toast(res.message ?? 'Saved');
    });

  const restore = () =>
    start(async () => {
      const res = await restoreSettingsAction(def.id);
      setConfirmRestore(false);
      if (!res.ok) return toast(res.error ?? 'Could not restore', 'error');
      toast('Defaults restored');
      location.reload();
    });

  const test = () =>
    start(async () => {
      const res = await sendDeliveryTestAction();
      toast(res.ok ? (res.message ?? 'Sent') : (res.error ?? 'Could not send'), res.ok ? 'success' : 'error');
    });

  const visible = def.fields.filter((f) => !f.when || values[f.when.key] === f.when.is);

  return (
    <form
      noValidate
      aria-label={`${def.title} settings`}
      className="flex flex-col gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <div className="flex flex-col gap-5 rounded-card border border-line bg-surface p-4 shadow-card sm:p-6">
        {visible.map((f) => (
          <FieldControl
            key={f.key}
            f={f}
            id={id(f.key)}
            value={values[f.key]}
            error={errors[f.key]}
            secretSet={secretsSet[f.key]}
            onChange={(v) => set(f.key, v)}
          />
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" loading={pending} disabled={pending}>
          Save changes
        </Button>
        {def.id === 'email' && (
          <Button
            variant="secondary"
            onClick={test}
            disabled={pending || dirty}
            title={dirty ? 'Save first: the test uses the saved settings' : undefined}
          >
            <Icon name="mail" /> Send test email
          </Button>
        )}
        <Button
          variant="ghost"
          className="sm:ml-auto"
          onClick={() => setConfirmRestore(true)}
          disabled={pending}
        >
          <Icon name="refresh" /> Restore defaults
        </Button>
      </div>
      {def.id === 'email' && dirty && (
        <p className="-mt-2 text-[13px] text-muted">
          Save your changes, then send a test email to check them.
        </p>
      )}

      <Dialog
        open={confirmRestore}
        onClose={() => setConfirmRestore(false)}
        title={`Restore ${def.title.toLowerCase()} defaults?`}
        description="Every setting on this screen goes back to its original value. The change is recorded in the audit log."
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmRestore(false)}>
              Cancel
            </Button>
            <Button variant="destructive" loading={pending} onClick={restore}>
              Restore defaults
            </Button>
          </>
        }
      >
        <span />
      </Dialog>
    </form>
  );
}

function FieldControl({
  f,
  id,
  value,
  error,
  secretSet,
  onChange,
}: {
  f: FieldDef;
  id: string;
  value: unknown;
  error?: string;
  secretSet?: boolean;
  onChange: (v: unknown) => void;
}) {
  if (f.kind === 'bool')
    return (
      <div className="flex flex-col gap-1">
        <Switch
          id={id}
          label={f.label}
          description={f.help}
          checked={value === true}
          onChange={(e) => onChange(e.target.checked)}
        />
        {error && <p className="text-[13px] font-semibold text-danger">{error}</p>}
      </div>
    );

  if (f.kind === 'multi') {
    const list = (value as string[] | undefined) ?? [];
    return (
      <fieldset className="flex flex-col gap-1">
        <legend className="mb-1 text-[13.5px] font-bold text-ink">{f.label}</legend>
        {f.help && <p className="mb-1 text-[13px] text-muted">{f.help}</p>}
        <div className="grid grid-cols-1 gap-x-6 sm:grid-cols-2">
          {f.options?.map((o) => (
            <Checkbox
              key={o.value}
              id={`${id}-${o.value}`}
              label={o.label}
              checked={list.includes(o.value)}
              onChange={(e) =>
                onChange(e.target.checked ? [...list, o.value] : list.filter((x) => x !== o.value))
              }
            />
          ))}
        </div>
        {error && <p className="text-[13px] font-semibold text-danger">{error}</p>}
      </fieldset>
    );
  }

  if (f.kind === 'colors') {
    const list = (value as string[] | undefined) ?? [];
    return (
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-[13.5px] font-bold text-ink">{f.label}</legend>
        {f.help && <p className="text-[13px] text-muted">{f.help}</p>}
        <ul className="flex flex-wrap gap-2.5" aria-label={f.label}>
          {list.map((c, i) => (
            <li
              key={i}
              className="flex items-center gap-1.5 rounded-full border border-line bg-tint py-1 pr-1 pl-1.5"
            >
              <input
                type="color"
                aria-label={`Colour ${i + 1}`}
                value={c}
                onChange={(e) => onChange(list.map((x, j) => (j === i ? e.target.value.toUpperCase() : x)))}
                className="size-8 cursor-pointer rounded-full border-0 bg-transparent p-0"
              />
              <span className="font-mono text-[13px] text-ink">{c}</span>
              <button
                type="button"
                aria-label={`Remove ${c}`}
                onClick={() => onChange(list.filter((_, j) => j !== i))}
                className="inline-flex size-7 items-center justify-center rounded-full text-muted hover:bg-danger-soft hover:text-danger"
              >
                <Icon name="close" />
              </button>
            </li>
          ))}
          {list.length < (f.max ?? 8) && (
            <li>
              <Button size="sm" variant="secondary" onClick={() => onChange([...list, '#0B4A6B'])}>
                <Icon name="plus" /> Add colour
              </Button>
            </li>
          )}
        </ul>
        {error && <p className="text-[13px] font-semibold text-danger">{error}</p>}
      </fieldset>
    );
  }

  const common = { id, invalid: !!error } as const;
  let control;
  if (f.kind === 'choice')
    control = (
      <Select {...common} value={String(value ?? '')} onChange={(e) => onChange(e.target.value)}>
        {f.options?.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </Select>
    );
  else if (f.kind === 'textarea' || f.kind === 'list' || f.kind === 'emails')
    control = (
      <Textarea
        {...common}
        rows={f.kind === 'textarea' ? 3 : 4}
        value={String(value ?? '')}
        placeholder={
          f.kind === 'emails' ? 'one address per line' : f.kind === 'list' ? 'one per line' : undefined
        }
        onChange={(e) => onChange(e.target.value)}
      />
    );
  else if (f.kind === 'number')
    control = (
      <div className="flex items-center gap-3">
        <Input
          {...common}
          type="number"
          inputMode="numeric"
          min={f.min}
          max={f.max}
          className="max-w-32"
          value={String(value ?? '')}
          onChange={(e) => onChange(e.target.value)}
        />
        {f.suffix && <span className="text-sm text-muted">{f.suffix}</span>}
      </div>
    );
  else
    control = (
      <Input
        {...common}
        type={
          f.kind === 'secret' ? 'password' : f.kind === 'email' ? 'email' : f.kind === 'url' ? 'url' : 'text'
        }
        inputMode={f.kind === 'numbers' ? 'numeric' : undefined}
        autoComplete={f.kind === 'secret' ? 'new-password' : 'off'}
        placeholder={f.kind === 'secret' && secretSet ? 'Saved. Type a new one to replace it' : undefined}
        value={String(value ?? '')}
        onChange={(e) => onChange(e.target.value)}
      />
    );
  return (
    <Field
      id={id}
      label={f.label}
      hint={f.kind === 'secret' ? 'Stored encrypted; never shown again.' : f.help}
      error={error}
    >
      {control}
    </Field>
  );
}
