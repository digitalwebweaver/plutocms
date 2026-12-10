import type { Metadata, Route } from 'next';
import Link from 'next/link';
import { AppBar, AppPage } from '@/components/app/app-shell';
import { buttonClass } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { RoleBadge, StatusPill } from '@/components/ui/pills';
import { getDb } from '@/db';
import { requirePagePermission } from '@/server/auth/session';
import { listTerms, ROLE_TITLE } from '@/server/services/lt-terms';
import { defaultTerms, listTeams } from '@/server/services/teams';
import { AddTeamForm, RollOverButton, TeamControls } from './team-controls';

export const metadata: Metadata = { title: 'Chapter teams', robots: { index: false } };

/** FR-TEAM-001/008: teams in display order with who serves now; reorder, rename, archive, roll over. */
export default async function TeamsPage() {
  const actor = await requirePagePermission('lt', 'team.manage');
  const db = getDb();
  const [teams, terms, lt] = await Promise.all([
    listTeams(db, actor),
    defaultTerms(db, actor.chapterId),
    listTerms(db, actor.chapterId),
  ]);
  const ltNow = lt.filter((t) => t.status === 'current');
  const currentCount = teams.reduce((n, t) => n + (t.archivedAt ? 0 : t.current.length), 0);

  return (
    <>
      <AppBar title="Chapter teams" back="/lt" />
      <AppPage
        title="Chapter teams"
        subtitle="Who serves the chapter this term. Roles show as badges on member pages and give no extra access."
      >
        <div className="mb-5 flex flex-wrap items-center gap-3">
          <RollOverButton next={terms.next} count={currentCount} />
        </div>
        <ol className="flex max-w-4xl flex-col gap-3" aria-label="Teams">
          {teams.map((t, i) => (
            <li key={t.id}>
              <Card className="flex flex-col gap-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="flex flex-wrap items-center gap-2 text-lg font-extrabold text-ink">
                      {t.name}
                      {t.archivedAt && <StatusPill status="ended">Archived</StatusPill>}
                    </h2>
                    <p className="text-sm text-muted">
                      {t.isLt
                        ? `${ltNow.length} LT ${ltNow.length === 1 ? 'role' : 'roles'} this term`
                        : `${t.current.length} serving now`}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {t.isLt ? (
                      <Link href="/lt/terms" className={buttonClass('secondary', 'sm')}>
                        LT terms
                      </Link>
                    ) : (
                      <Link href={`/lt/teams/${t.id}` as Route} className={buttonClass('secondary', 'sm')}>
                        Manage
                      </Link>
                    )}
                    <TeamControls
                      teamId={t.id}
                      name={t.name}
                      archived={!!t.archivedAt}
                      locked={t.isLt}
                      first={i === 0}
                      last={i === teams.length - 1}
                    />
                  </div>
                </div>
                {(t.isLt ? ltNow.length : t.current.length) > 0 && (
                  <ul className="flex flex-wrap gap-2" aria-label={`${t.name} now`}>
                    {t.isLt
                      ? ltNow.map((r) => (
                          <li key={r.id}>
                            <RoleBadge lead>{`${ROLE_TITLE[r.role]}: ${r.name}`}</RoleBadge>
                          </li>
                        ))
                      : t.current.map((a) => (
                          <li key={a.id}>
                            <RoleBadge
                              lead={a.position === 'lead'}
                            >{`${a.name} · ${a.displayTitle}`}</RoleBadge>
                          </li>
                        ))}
                  </ul>
                )}
              </Card>
            </li>
          ))}
        </ol>
        <Card className="mt-5 max-w-4xl">
          <AddTeamForm />
        </Card>
      </AppPage>
    </>
  );
}
