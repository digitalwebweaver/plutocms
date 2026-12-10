'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { buttonClass } from '@/components/ui/button';
import { Spinner } from '@/components/ui/feedback';
import { Icon } from '@/components/ui/icon';
import type { ImportStatus } from '@/server/services/member-import';

/** Server renders the job state; while it runs, refresh every 1.5 s. Leaving and coming back works. */
export function ImportProgress({ status }: { status: ImportStatus }) {
  const router = useRouter();
  const running = !status.result && !status.failed;
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => router.refresh(), 1500);
    return () => clearInterval(t);
  }, [running, router]);

  if (status.failed)
    return (
      <div className="flex flex-col gap-4">
        <p role="alert" className="rounded-input bg-danger-soft px-4 py-3 text-sm font-semibold text-danger">
          The import stopped with an error. Members created before the error are kept; upload the file again
          and they’ll show as already members.
        </p>
        <Link href="/lt/members/import" className={buttonClass('secondary', 'sm')}>
          Try again
        </Link>
      </div>
    );

  if (!status.result) {
    const pct = status.total ? Math.round((status.done / status.total) * 100) : 0;
    return (
      <div className="flex flex-col gap-4" aria-live="polite">
        <p className="flex items-center gap-2 font-semibold text-ink">
          <Spinner /> {status.state === 'waiting' ? 'Waiting to start…' : 'Importing…'}
        </p>
        <div
          role="progressbar"
          aria-label="Import progress"
          aria-valuemin={0}
          aria-valuemax={status.total}
          aria-valuenow={status.done}
          className="h-3 overflow-hidden rounded-full bg-brand-soft"
        >
          <div
            className="h-full rounded-full bg-grad transition-[width] duration-500"
            style={{ width: `${pct}%` }}
          />
        </div>
        <p className="text-sm text-muted tabular-nums">
          {status.done} of {status.total} rows · you can leave this page and come back.
        </p>
      </div>
    );
  }

  const r = status.result;
  return (
    <div className="flex flex-col gap-5">
      <p
        role="status"
        className="flex items-center gap-2 rounded-input bg-success-soft px-4 py-3 font-semibold text-success"
      >
        <Icon name="check" /> Import finished: {r.created} {r.created === 1 ? 'member' : 'members'} added
        {r.invited ? `, ${r.invited} invited` : ''}.
      </p>
      {r.skipped.length > 0 && (
        <section aria-labelledby="skipped-h">
          <h2 id="skipped-h" className="mb-2 font-bold text-ink">
            {r.skipped.length} skipped
          </h2>
          <ul
            className="flex flex-col divide-y divide-line rounded-card border border-line"
            aria-label="Skipped rows"
          >
            {r.skipped.map((s) => (
              <li key={s.line} className="flex gap-3 p-3 text-sm">
                <span className="w-14 flex-none font-bold text-muted tabular-nums">Row {s.line}</span>
                <span className="min-w-0">
                  <span className="block truncate font-semibold text-ink">{s.email || '(no email)'}</span>
                  <span className="block text-danger">{s.reason}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
      <div className="flex flex-wrap gap-3">
        <Link href="/lt/members?status=invited" className={buttonClass('primary', 'sm')}>
          See new members
        </Link>
        <Link href="/lt/members/import" className={buttonClass('secondary', 'sm')}>
          Import another file
        </Link>
      </div>
    </div>
  );
}
