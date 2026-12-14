import type { Metadata, Route } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { AppBar, AppPage } from '@/components/app/app-shell';
import { MemberForm } from '@/components/app/member-form';
import { memberPill, membershipPill } from '@/components/app/member-status';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/feedback';
import { RoleBadge, StatusPill } from '@/components/ui/pills';
import { getDb } from '@/db';
import { cn } from '@/lib/cn';
import { formatDate, formatDateTime } from '@/lib/format';
import { updateMemberAction } from '@/server/actions/members';
import { requirePagePermission } from '@/server/auth/session';
import { listCategories } from '@/server/services/categories';
import { getMember, memberActivity } from '@/server/services/members';
import { getMembership, renewalHistory } from '@/server/services/membership';
import type { Actor } from '@/server/auth/actor';
import { termRange, todayIn } from '@/lib/format';
import { memberAssignments, memberBadges } from '@/server/services/teams';
import { buttonClass } from '@/components/ui/button';
import { MemberActions } from './member-actions';
import { RenewButton } from './renew-form';

export const metadata: Metadata = { title: 'Member', robots: { index: false } };

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string; created?: string }> };

const TABS = [
  { key: 'profile', label: 'Profile' },
  { key: 'membership', label: 'Membership' },
  { key: 'teams', label: 'Teams' },
  { key: 'activity', label: 'Activity' },
] as const;

/** Readable labels for audit actions in the Activity tab. */
const ACTION_LABEL: Record<string, string> = {
  'member.created': 'Member added',
  'member.updated': 'Details updated',
  'member.invite_sent': 'Invite sent',
  'member.invite_link': 'Invite link created',
  'member.password_reset_sent': 'Password reset link sent',
  'member.status.active': 'Reactivated',
  'member.status.on_hold': 'Put on hold',
  'member.status.suspended': 'Suspended',
  'member.status.deactivated': 'Deactivated',
  'auth.login': 'Logged in',
  'auth.login_failed': 'Failed login attempt',
  'auth.activated_by_code': 'Joined by email code',
  'auth.logout': 'Logged out',
  'auth.password_changed': 'Changed password',
  'auth.password_reset': 'Reset password',
  'auth.2fa_enabled': 'Turned on two-step verification',
  'auth.2fa_disabled': 'Turned off two-step verification',
  'membership.renewed': 'Membership renewed',
  'member.imported': 'Imported members',
  'team.assigned': 'Added to a team',
  'team.unassigned': 'Removed from a team',
  'lt_term.created': 'LT term added',
  'lt_term.ended': 'LT term ended',
};

/** Member detail for the LT (FR-MEM-004…009, FR-LT-008). */
export default async function MemberPage({ params, searchParams }: Props) {
  const actor = await requirePagePermission('lt', 'profile.edit.any');
  const { id } = await params;
  const { tab = 'profile', created } = await searchParams;
  const db = getDb();
  const member = await getMember(db, actor.chapterId, Number(id) || 0);
  if (!member) notFound();
  const active = TABS.some((t) => t.key === tab) ? tab : 'profile';

  return (
    <>
      <AppBar title={member.name} back="/lt/members" />
      <AppPage>
        {created && (
          <p
            role="status"
            className="mb-4 rounded-input bg-success-soft px-4 py-3 text-sm font-semibold text-success"
          >
            Member added.
            {member.accountStatus === 'invited'
              ? ' Send the invite when you’re ready, if you didn’t already.'
              : ''}
          </p>
        )}
        <Card className="mb-5 flex flex-col gap-4">
          <div className="flex items-start gap-4">
            <span className="inline-flex size-14 flex-none items-center justify-center rounded-full bg-grad text-xl font-bold text-white">
              {member.name.replace(/^Dr\.\s*/, '').charAt(0)}
            </span>
            <div className="min-w-0 flex-1">
              <h1 className="text-2xl font-extrabold tracking-tight text-ink">{member.name}</h1>
              <p className="text-muted">
                {member.businessName}
                {member.category ? ` · ${member.category}` : ''}
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                <StatusPill status={memberPill(member.status, member.accountStatus)} />
                {member.emailBouncedAt && <StatusPill status="suspended">Email not reachable</StatusPill>}
                {member.publishedAt ? (
                  <StatusPill status="published">Page live</StatusPill>
                ) : (
                  <StatusPill status="draft">Page draft</StatusPill>
                )}
              </div>
            </div>
          </div>
          <MemberActions
            memberId={member.id}
            name={member.name}
            status={member.status}
            accountStatus={member.accountStatus}
            isSelf={member.userId === actor.userId}
            canErase={actor.isSuperAdmin && !member.name.startsWith('Deleted member')}
          />
        </Card>

        <nav aria-label="Member sections" className="-mx-4 mb-5 overflow-x-auto px-4 lg:mx-0 lg:px-0">
          <ul className="flex w-max gap-1 rounded-full bg-brand-soft p-1">
            {TABS.map((t) => (
              <li key={t.key}>
                <Link
                  href={`/lt/members/${member.id}${t.key === 'profile' ? '' : `?tab=${t.key}`}` as Route}
                  aria-current={t.key === active ? 'page' : undefined}
                  className={cn(
                    'inline-flex min-h-10 items-center rounded-full px-4 text-sm font-bold',
                    t.key === active ? 'bg-surface text-brand shadow-sm' : 'text-muted hover:text-ink',
                  )}
                >
                  {t.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        {active === 'profile' && (
          <Card className="max-w-3xl">
            <MemberForm
              action={updateMemberAction.bind(null, member.id)}
              categories={await listCategories(db, actor.chapterId)}
              values={{
                name: member.name,
                businessName: member.businessName,
                email: member.email,
                mobile: member.mobile ?? '',
                categoryId: member.categoryId,
                city: member.city ?? '',
                registeredOn: member.registeredOn ?? '',
              }}
              submitLabel="Save details"
              emailLocked={member.accountStatus !== 'invited'}
            />
          </Card>
        )}

        {active === 'membership' && (
          <Card className="max-w-3xl">
            <MembershipTab actor={actor} memberId={member.id} />
          </Card>
        )}

        {active === 'teams' && (
          <Card className="max-w-3xl">
            <TeamsTab memberId={member.id} userId={member.userId} />
          </Card>
        )}

        {active === 'activity' && (
          <Card className="max-w-3xl">
            <ActivityTab chapterId={actor.chapterId} memberId={member.id} userId={member.userId} />
          </Card>
        )}
      </AppPage>
    </>
  );
}

async function TeamsTab({ memberId, userId }: { memberId: number; userId: string }) {
  const db = getDb();
  const [badges, history] = await Promise.all([
    memberBadges(db, { id: memberId, userId }),
    memberAssignments(db, memberId),
  ]);
  const past = history.filter((h) => h.status !== 'current');
  if (!badges.length && !past.length)
    return (
      <EmptyState
        icon="users"
        title="No roles yet"
        description="LT roles and chapter teams show here."
        action={
          <Link href="/lt/teams" className={buttonClass('secondary', 'sm')}>
            Chapter teams
          </Link>
        }
      />
    );
  return (
    <div className="flex flex-col gap-5">
      <section aria-labelledby="badges-h">
        <h2 id="badges-h" className="mb-2 font-bold text-ink">
          Current roles
        </h2>
        {badges.length ? (
          <ul className="flex flex-wrap gap-2" aria-label="Current roles">
            {badges.map((b) => (
              <li key={b.label}>
                <RoleBadge lead={b.lead}>{b.label}</RoleBadge>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted">None this term.</p>
        )}
      </section>
      {past.length > 0 && (
        <section aria-labelledby="service-h">
          <h2 id="service-h" className="mb-2 font-bold text-ink">
            Other terms
          </h2>
          <ul className="divide-y divide-line">
            {past.map((h) => (
              <li key={h.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                <span className="font-semibold text-ink">{h.displayTitle}</span>
                <span className="text-muted tabular-nums">
                  {termRange(h.startsOn, h.endsOn)}
                  {h.status === 'upcoming' ? ' · upcoming' : ''}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

async function ActivityTab({
  chapterId,
  memberId,
  userId,
}: {
  chapterId: number;
  memberId: number;
  userId: string;
}) {
  const rows = await memberActivity(getDb(), chapterId, memberId, userId);
  if (!rows.length) return <EmptyState icon="list" title="No activity yet" />;
  return (
    <ol className="divide-y divide-line">
      {rows.map((r) => (
        <li key={r.id} className="flex items-start justify-between gap-4 py-3">
          <span className="min-w-0">
            <span className="block font-semibold text-ink">{ACTION_LABEL[r.action] ?? r.action}</span>
            {r.actorName && <span className="block text-[13px] text-muted">by {r.actorName}</span>}
          </span>
          <time className="text-[13px] whitespace-nowrap text-muted tabular-nums">
            {formatDateTime(r.createdAt)}
          </time>
        </li>
      ))}
    </ol>
  );
}

async function MembershipTab({ actor, memberId }: { actor: Actor; memberId: number }) {
  const db = getDb();
  const today = todayIn();
  const [ms, history] = await Promise.all([
    getMembership(db, actor, memberId, today),
    renewalHistory(db, actor, memberId),
  ]);
  const state = ms?.state;
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <dl className="grid flex-1 grid-cols-2 gap-4 sm:grid-cols-3">
          <div>
            <dt className="text-[13px] font-bold text-muted">Joined the chapter</dt>
            <dd className="mt-1 font-semibold text-ink">
              {ms?.registeredOn ? formatDate(ms.registeredOn) : 'Not set'}
            </dd>
          </div>
          <div>
            <dt className="text-[13px] font-bold text-muted">Membership expires</dt>
            <dd className="mt-1 font-semibold text-ink">
              {ms?.expiresOn ? formatDate(ms.expiresOn) : 'Not set'}
            </dd>
          </div>
          <div>
            <dt className="text-[13px] font-bold text-muted">Status</dt>
            <dd className="mt-1 flex flex-wrap items-center gap-2">
              {state ? (
                <>
                  <StatusPill status={membershipPill(state.status)} />
                  <span className="text-sm text-muted tabular-nums">
                    {state.daysLeft >= 0
                      ? `${state.daysLeft} ${state.daysLeft === 1 ? 'day' : 'days'} left`
                      : `Expired ${-state.daysLeft} ${state.daysLeft === -1 ? 'day' : 'days'} ago`}
                  </span>
                </>
              ) : (
                <span className="text-sm text-muted">No expiry date yet</span>
              )}
            </dd>
          </div>
        </dl>
        <RenewButton memberId={memberId} expiresOn={ms?.expiresOn ?? null} today={today} />
      </div>
      <section aria-labelledby="renewals-h">
        <h2 id="renewals-h" className="mb-2 font-bold text-ink">
          Renewal history
        </h2>
        {history.length === 0 ? (
          <p className="text-sm text-muted">No renewals recorded yet.</p>
        ) : (
          <ol className="divide-y divide-line" aria-label="Renewal history">
            {history.map((h) => (
              <li key={h.id} className="flex items-start justify-between gap-4 py-3">
                <span className="min-w-0">
                  <span className="block font-semibold text-ink">
                    {h.previousExpiresOn ? `${formatDate(h.previousExpiresOn)} → ` : 'Set to '}
                    {formatDate(h.newExpiresOn)}
                  </span>
                  <span className="block text-[13px] text-muted">
                    {h.renewedBy ? `by ${h.renewedBy}` : ''}
                    {h.note ? ` · ${h.note}` : ''}
                  </span>
                </span>
                <time className="text-[13px] whitespace-nowrap text-muted tabular-nums">
                  {formatDateTime(h.renewedAt)}
                </time>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}
