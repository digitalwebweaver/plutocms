import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { AppBar, AppPage } from '@/components/app/app-shell';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/feedback';
import { RoleBadge, StatusPill } from '@/components/ui/pills';
import { getDb } from '@/db';
import { termRange } from '@/lib/format';
import { requirePagePermission } from '@/server/auth/session';
import { assignableMembers, defaultTerms, getTeam, LT_TEAM, TeamError } from '@/server/services/teams';
import { AddAssignmentButton, EndAssignmentButton } from './assignment-controls';

export const metadata: Metadata = { title: 'Team', robots: { index: false } };

type Props = { params: Promise<{ id: string }> };

const GROUPS = [
  { key: 'current', title: 'Serving now' },
  { key: 'upcoming', title: 'Upcoming' },
  { key: 'past', title: 'Past terms' },
] as const;

/** FR-TEAM-002/003: assignments per term with lead/member and display title. */
export default async function TeamPage({ params }: Props) {
  const actor = await requirePagePermission('lt', 'team.manage');
  const db = getDb();
  const { id } = await params;
  const data = await getTeam(db, actor, Number(id) || 0).catch((e: unknown) => {
    if (e instanceof TeamError) notFound();
    throw e;
  });
  if (data.team.name === LT_TEAM) redirect('/lt/terms');
  const [people, terms] = await Promise.all([
    assignableMembers(db, actor.chapterId),
    defaultTerms(db, actor.chapterId),
  ]);
  const { team, assignments } = data;

  return (
    <>
      <AppBar title={team.name} back="/lt/teams" />
      <AppPage title={team.name} subtitle="Badges show on each member’s page for the dates below.">
        <div className="mb-5 flex flex-wrap items-center gap-3">
          {team.archivedAt ? (
            <StatusPill status="ended">Archived: restore it on Chapter teams to add people</StatusPill>
          ) : (
            <AddAssignmentButton
              teamId={team.id}
              people={people}
              titles={{
                lead: team.leadTitle ?? `${team.name} Lead`,
                member: team.memberTitle ?? `${team.name} Member`,
              }}
              terms={terms}
            />
          )}
        </div>
        <div className="flex max-w-3xl flex-col gap-5">
          {GROUPS.map((g) => {
            const rows = assignments.filter((a) => a.status === g.key);
            if (g.key !== 'current' && !rows.length) return null;
            return (
              <Card key={g.key}>
                <h2 className="mb-3 font-bold text-ink">{g.title}</h2>
                {rows.length === 0 ? (
                  <EmptyState
                    icon="users"
                    title="Nobody yet"
                    description="Add a lead and members for this term."
                  />
                ) : (
                  <ul className="divide-y divide-line" aria-label={g.title}>
                    {rows.map((a) => (
                      <li key={a.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                        <span className="min-w-0">
                          <span className="block font-semibold text-ink">{a.name}</span>
                          <span className="mt-1 flex flex-wrap items-center gap-2 text-[13px] text-muted">
                            <RoleBadge lead={a.position === 'lead'}>{a.displayTitle}</RoleBadge>
                            <span className="tabular-nums">{termRange(a.startsOn, a.endsOn)}</span>
                          </span>
                        </span>
                        {g.key !== 'past' && (
                          <EndAssignmentButton
                            assignmentId={a.id}
                            teamId={team.id}
                            name={a.name}
                            upcoming={g.key === 'upcoming'}
                          />
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            );
          })}
        </div>
      </AppPage>
    </>
  );
}
