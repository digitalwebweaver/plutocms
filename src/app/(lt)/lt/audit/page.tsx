import type { Metadata, Route } from 'next';
import Link from 'next/link';
import { AppBar, AppPage } from '@/components/app/app-shell';
import { AuditList } from '@/components/app/audit-list';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/feedback';
import { Field, Input, Select } from '@/components/ui/field';
import { buttonClass } from '@/components/ui/button';
import { getDb } from '@/db';
import { requirePagePermission } from '@/server/auth/session';
import { hasPermission } from '@/server/rbac/require';
import { ACTION_GROUPS, auditActors, auditEntries } from '@/server/services/audit-log';
import { listMembers } from '@/server/services/members';

export const metadata: Metadata = { title: 'Audit log', robots: { index: false } };

type Props = { searchParams: Promise<Record<string, string | undefined>> };

/** FR-LT-010: filter by person, member, action type and dates; diffs per entry; CSV for President/Super Admin. */
export default async function AuditPage({ searchParams }: Props) {
  const actor = await requirePagePermission('lt', 'audit.view');
  const db = getDb();
  const sp = await searchParams;
  const [res, actors, people, canExport] = await Promise.all([
    auditEntries(db, actor, sp),
    auditActors(db, actor),
    listMembers(db, actor.chapterId),
    hasPermission(db, actor, 'audit.export'),
  ]);
  const f = res.filter;
  const qs = (over: Record<string, string | number | undefined>) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries({ ...f, ...over }))
      if (v !== undefined && v !== '') p.set(k, String(v));
    return p.toString();
  };
  return (
    <>
      <AppBar title="Audit log" back="/lt" />
      <AppPage title="Audit log" subtitle="Who did what, and when. Open an entry to see what changed.">
        <div className="flex max-w-5xl flex-col gap-5">
          <Card>
            <form
              method="get"
              className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
              aria-label="Filter audit log"
            >
              <Field id="a-actor" label="Done by">
                <Select id="a-actor" name="actor" defaultValue={f.actor ?? ''}>
                  <option value="">Anyone</option>
                  {actors.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field id="a-member" label="Member">
                <Select id="a-member" name="member" defaultValue={f.member ? String(f.member) : ''}>
                  <option value="">Any member</option>
                  {people.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} · {m.businessName}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field id="a-group" label="Type of action">
                <Select id="a-group" name="group" defaultValue={f.group ?? ''}>
                  <option value="">All actions</option>
                  {ACTION_GROUPS.map((g) => (
                    <option key={g.value} value={g.value}>
                      {g.label}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field id="a-from" label="From">
                <Input id="a-from" name="from" type="date" defaultValue={f.from ?? ''} />
              </Field>
              <Field id="a-to" label="To">
                <Input id="a-to" name="to" type="date" defaultValue={f.to ?? ''} />
              </Field>
              <div className="flex items-end gap-2">
                <button type="submit" className={buttonClass('primary')}>
                  Apply
                </button>
                <Link href="/lt/audit" className={buttonClass('ghost')}>
                  Clear
                </Link>
              </div>
            </form>
          </Card>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted">
              Page {res.page}
              {res.entries.length ? ` · ${res.entries.length} entries` : ''}
            </p>
            {canExport && (
              <a
                href={`/lt/audit/export?${qs({ page: undefined })}`}
                className={buttonClass('secondary', 'sm')}
                download
              >
                Export CSV
              </a>
            )}
          </div>
          {res.entries.length === 0 ? (
            <Card>
              <EmptyState
                icon="list"
                title="No entries match"
                description="Try a wider date range or fewer filters."
              />
            </Card>
          ) : (
            <AuditList entries={res.entries} label="Audit entries" showIp />
          )}
          {(res.page > 1 || res.more) && (
            <nav aria-label="Pages" className="flex justify-between">
              {res.page > 1 ? (
                <Link
                  href={`/lt/audit?${qs({ page: res.page - 1 })}` as Route}
                  className={buttonClass('ghost', 'sm')}
                >
                  ← Newer
                </Link>
              ) : (
                <span />
              )}
              {res.more && (
                <Link
                  href={`/lt/audit?${qs({ page: res.page + 1 })}` as Route}
                  className={buttonClass('ghost', 'sm')}
                >
                  Older →
                </Link>
              )}
            </nav>
          )}
        </div>
      </AppPage>
    </>
  );
}
