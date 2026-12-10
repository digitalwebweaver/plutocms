'use client';

import { useActionState, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/controls';
import { Field } from '@/components/ui/field';
import { Icon } from '@/components/ui/icon';
import {
  previewImportAction,
  startImportAction,
  type ActionState,
  type ImportPreviewState,
} from '@/server/actions/members';

const SHOW = 50;

/** Step 1 uploads and checks; step 2 shows the report and confirms. Nothing is saved before step 2. */
export function ImportForm() {
  const [preview, previewAction, checking] = useActionState<ImportPreviewState, FormData>(
    previewImportAction,
    {},
  );
  const [start, startAction, starting] = useActionState<ActionState, FormData>(startImportAction, {});
  const [reset, setReset] = useState(0);
  const checked = preview.ready && reset === 0 && !checking;

  if (!checked)
    return (
      <form
        action={(fd) => {
          setReset(0);
          previewAction(fd);
        }}
        className="flex flex-col gap-5"
      >
        {preview.error && (
          <p
            role="alert"
            className="rounded-input bg-danger-soft px-4 py-3 text-sm font-semibold text-danger"
          >
            {preview.error}
          </p>
        )}
        <Field id="import-file" label="Spreadsheet" hint=".csv or .xlsx, up to 2 MB and 2,000 members.">
          <input
            id="import-file"
            name="file"
            type="file"
            required
            accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            aria-describedby="import-file-hint"
            className="w-full rounded-input border border-dashed border-line-strong bg-tint p-4 text-sm text-ink file:mr-4 file:min-h-10 file:rounded-full file:border-0 file:bg-brand file:px-4 file:font-bold file:text-white"
          />
        </Field>
        <Button type="submit" disabled={checking} className="self-start">
          {checking ? 'Checking…' : 'Check file'}
        </Button>
      </form>
    );

  const ready = preview.ready ?? [];
  const problems = preview.problems ?? [];
  return (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-card bg-success-soft p-4">
          <p className="text-[26px] leading-none font-extrabold text-success tabular-nums">{ready.length}</p>
          <p className="mt-1 text-sm font-semibold text-success">ready to import</p>
        </div>
        <div className={problems.length ? 'rounded-card bg-danger-soft p-4' : 'rounded-card bg-tint p-4'}>
          <p
            className={`text-[26px] leading-none font-extrabold tabular-nums ${problems.length ? 'text-danger' : 'text-muted'}`}
          >
            {problems.length}
          </p>
          <p className={`mt-1 text-sm font-semibold ${problems.length ? 'text-danger' : 'text-muted'}`}>
            {problems.length === 1 ? 'row will be skipped' : 'rows will be skipped'}
          </p>
        </div>
      </div>
      <p className="text-sm text-muted">
        Checked <span className="font-semibold text-ink">{preview.fileName}</span>. Nothing has been saved
        yet.
      </p>

      {problems.length > 0 && (
        <section aria-labelledby="problems-h">
          <h2 id="problems-h" className="mb-2 font-bold text-ink">
            Rows with problems
          </h2>
          <ul
            className="flex flex-col divide-y divide-line rounded-card border border-line"
            aria-label="Rows with problems"
          >
            {problems.map((p) => (
              <li key={p.line} className="flex gap-3 p-3 text-sm">
                <span className="w-14 flex-none font-bold text-muted tabular-nums">Row {p.line}</span>
                <span className="min-w-0">
                  <span className="block truncate font-semibold text-ink">
                    {p.name || p.email || '(empty)'}
                  </span>
                  {p.errors.map((e) => (
                    <span key={e} className="flex items-start gap-1.5 text-danger">
                      <Icon name="alert" className="mt-0.5 flex-none" /> {e}
                    </span>
                  ))}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {ready.length > 0 && (
        <section aria-labelledby="ready-h">
          <h2 id="ready-h" className="mb-2 font-bold text-ink">
            Ready to import
          </h2>
          <ul
            className="flex flex-col divide-y divide-line rounded-card border border-line"
            aria-label="Ready to import"
          >
            {ready.slice(0, SHOW).map((r) => (
              <li key={r.line} className="flex gap-3 p-3 text-sm">
                <span className="w-14 flex-none font-bold text-muted tabular-nums">Row {r.line}</span>
                <span className="min-w-0">
                  <span className="block truncate font-semibold text-ink">{r.name}</span>
                  <span className="block truncate text-muted">
                    {r.businessName} · {r.email}
                  </span>
                </span>
              </li>
            ))}
          </ul>
          {ready.length > SHOW && <p className="mt-2 text-sm text-muted">and {ready.length - SHOW} more.</p>}
        </section>
      )}

      <form action={startAction} className="flex flex-col gap-4 border-t border-line pt-5">
        {start.error && (
          <p
            role="alert"
            className="rounded-input bg-danger-soft px-4 py-3 text-sm font-semibold text-danger"
          >
            {start.error}
          </p>
        )}
        <input type="hidden" name="rows" value={JSON.stringify(preview.all ?? [])} />
        {ready.length > 0 && (
          <Checkbox
            id="import-invite"
            name="invite"
            label="Email the invites after importing"
            description="Each new member gets a link to set their password. You can also send invites later."
          />
        )}
        <div className="flex flex-wrap gap-3">
          {ready.length > 0 && (
            <Button type="submit" disabled={starting}>
              {starting ? 'Starting…' : `Import ${ready.length} ${ready.length === 1 ? 'member' : 'members'}`}
            </Button>
          )}
          <Button type="button" variant="secondary" onClick={() => setReset((n) => n + 1)}>
            Choose another file
          </Button>
        </div>
      </form>
    </div>
  );
}
