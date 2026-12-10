import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { AppBar, AppPage } from '@/components/app/app-shell';
import { Card } from '@/components/ui/card';
import { StatusPill } from '@/components/ui/pills';
import { getDb } from '@/db';
import { formatDateTime } from '@/lib/format';
import { requirePagePermission } from '@/server/auth/session';
import { getVisitor, type VisitorStatus } from '@/server/services/visitors';
import { VisitorForm } from './visitor-form';

export const metadata: Metadata = { title: 'Visitor', robots: { index: false } };

type Props = { params: Promise<{ id: string }> };

/** FR-LT-004: one request: contact details, assignee, status and notes. */
export default async function VisitorPage({ params }: Props) {
  const actor = await requirePagePermission('lt', 'enquiry.visitor.manage');
  const v = await getVisitor(getDb(), actor, Number((await params).id) || 0);
  if (!v) notFound();
  const phone = v.phone.replace(/\D/g, '');
  const rows: [string, string | null][] = [
    ['Phone', v.phone],
    ['Email', v.email],
    ['Business', v.business],
    ['Received', formatDateTime(v.createdAt)],
  ];
  return (
    <>
      <AppBar title={v.name} back="/lt/visitors" />
      <AppPage
        title={v.name}
        subtitle={v.kind === 'join' ? 'Wants to join the chapter' : 'Wants to visit a meeting'}
      >
        <div className="grid max-w-5xl grid-cols-1 gap-5 lg:grid-cols-2 lg:items-start">
          <Card className="flex flex-col gap-4">
            <div>
              <StatusPill status={v.status as VisitorStatus} />
            </div>
            <dl className="flex flex-col divide-y divide-line">
              {rows.map(([k, val]) => (
                <div key={k} className="flex gap-4 py-2.5">
                  <dt className="w-24 flex-none text-[13px] text-muted">{k}</dt>
                  <dd className="min-w-0 font-semibold break-words text-ink">{val ?? '—'}</dd>
                </div>
              ))}
            </dl>
            {v.message && (
              <p className="rounded-card bg-tint p-4 text-sm whitespace-pre-line text-ink">{v.message}</p>
            )}
            <div className="flex flex-wrap gap-2">
              <a
                href={`tel:${v.phone}`}
                className="inline-flex min-h-11 items-center rounded-full bg-brand px-5 text-sm font-bold text-white"
              >
                Call
              </a>
              <a
                href={`https://wa.me/${phone}`}
                target="_blank"
                rel="noopener"
                className="inline-flex min-h-11 items-center rounded-full border border-line-strong px-5 text-sm font-bold text-brand"
              >
                WhatsApp
              </a>
              {v.email && (
                <a
                  href={`mailto:${v.email}`}
                  className="inline-flex min-h-11 items-center rounded-full border border-line-strong px-5 text-sm font-bold text-brand"
                >
                  Email
                </a>
              )}
            </div>
          </Card>
          <Card>
            <VisitorForm
              id={v.id}
              status={v.status as VisitorStatus}
              assignedTo={v.assignedTo}
              notes={v.notes}
              people={v.people.map((p) => ({ id: p.userId, label: `${p.name} · ${p.roleTitle}` }))}
            />
          </Card>
        </div>
      </AppPage>
    </>
  );
}
