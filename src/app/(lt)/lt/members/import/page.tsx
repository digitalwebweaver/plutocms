import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { AppBar, AppPage } from '@/components/app/app-shell';
import { buttonClass } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { getDb } from '@/db';
import { requirePagePermission } from '@/server/auth/session';
import { getImportStatus, IMPORT_COLUMNS } from '@/server/services/member-import';
import { ImportForm } from './import-form';
import { ImportProgress } from './import-progress';

export const metadata: Metadata = { title: 'Import members', robots: { index: false } };

type Props = { searchParams: Promise<{ job?: string }> };

/** FR-MEM-003: upload → preview with row errors → confirm → background job with progress. */
export default async function ImportPage({ searchParams }: Props) {
  const actor = await requirePagePermission('lt', 'member.create');
  const { job } = await searchParams;

  if (job) {
    const status = await getImportStatus(getDb(), actor, job.slice(0, 40));
    if (!status) notFound();
    return (
      <>
        <AppBar title="Import members" back="/lt/members" />
        <AppPage title="Importing members">
          <Card className="max-w-3xl">
            <ImportProgress status={status} />
          </Card>
        </AppPage>
      </>
    );
  }

  return (
    <>
      <AppBar title="Import members" back="/lt/members" />
      <AppPage
        title="Import members"
        subtitle="Add the whole roster from a spreadsheet. You’ll see every row checked before anything is saved."
      >
        <div className="grid max-w-5xl grid-cols-1 gap-5 lg:grid-cols-[1fr_300px] lg:items-start">
          <Card>
            <ImportForm />
          </Card>
          <Card className="flex flex-col gap-3 text-sm">
            <h2 className="font-bold text-ink">Spreadsheet format</h2>
            <p className="text-muted">One member per row, with these columns:</p>
            <ul className="flex flex-wrap gap-1.5">
              {IMPORT_COLUMNS.map((c) => (
                <li
                  key={c}
                  className="rounded-chip bg-brand-soft px-2.5 py-1 text-[13px] font-semibold text-brand"
                >
                  {c}
                </li>
              ))}
            </ul>
            <p className="text-muted">
              Name, business name and email are required. Dates can be DD/MM/YYYY or YYYY-MM-DD. Categories
              must already exist.
            </p>
            <a
              href="/templates/member-import-template.csv"
              download
              className={buttonClass('secondary', 'sm')}
            >
              Download template (CSV)
            </a>
            <Link href="/lt/categories" className="font-semibold text-brand hover:underline">
              Manage categories
            </Link>
          </Card>
        </div>
      </AppPage>
    </>
  );
}
