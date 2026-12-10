import type { Change } from '@/server/services/audit-log';
import { formatDateTime } from '@/lib/format';

export type AuditRow = {
  id: number;
  label: string;
  action: string;
  actorName: string | null;
  target: string | null;
  ip: string | null;
  createdAt: Date;
  changes: Change[];
};

/** Audit entries with a before/after table per entry (FR-LT-010). */
export function AuditList({
  entries,
  label,
  showIp = false,
}: {
  entries: AuditRow[];
  label: string;
  showIp?: boolean;
}) {
  return (
    <ol className="flex flex-col gap-2" aria-label={label}>
      {entries.map((e) => (
        <li key={e.id} className="rounded-card border border-line bg-surface">
          <details className="group">
            <summary className="flex cursor-pointer list-none items-start justify-between gap-3 p-4">
              <span className="min-w-0">
                <span className="block font-bold text-ink">{e.label}</span>
                <span className="block text-[13px] text-muted">
                  {e.actorName ?? 'System'}
                  {e.target ? ` → ${e.target}` : ''}
                </span>
              </span>
              <span className="flex flex-none flex-col items-end gap-1">
                <time className="text-[12.5px] text-muted tabular-nums">{formatDateTime(e.createdAt)}</time>
                {e.changes.length > 0 && (
                  <span className="text-[12px] font-bold text-brand-2">
                    {e.changes.length} change{e.changes.length === 1 ? '' : 's'}
                  </span>
                )}
              </span>
            </summary>
            <div className="border-t border-line px-4 pt-3 pb-4">
              {e.changes.length === 0 ? (
                <p className="text-sm text-muted">No field changes recorded.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-[13px]">
                    <caption className="sr-only">Changes</caption>
                    <thead>
                      <tr className="text-muted">
                        <th scope="col" className="py-1 pr-3 font-semibold">
                          Field
                        </th>
                        <th scope="col" className="py-1 pr-3 font-semibold">
                          Before
                        </th>
                        <th scope="col" className="py-1 font-semibold">
                          After
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {e.changes.map((c) => (
                        <tr key={c.field} className="border-t border-line align-top">
                          <th scope="row" className="py-1.5 pr-3 font-semibold text-ink">
                            {c.field}
                          </th>
                          <td className="max-w-[260px] py-1.5 pr-3 break-words text-danger">{c.before}</td>
                          <td className="max-w-[260px] py-1.5 break-words text-success">{c.after}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              <p className="mt-2 text-[12px] text-muted">
                {e.action}
                {showIp && e.ip ? ` · ${e.ip}` : ''}
              </p>
            </div>
          </details>
        </li>
      ))}
    </ol>
  );
}
