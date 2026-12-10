import { cn } from '@/lib/cn';

export type Status =
  | 'active'
  | 'expiring'
  | 'expired'
  | 'on-hold'
  | 'ended'
  | 'suspended'
  | 'deactivated'
  | 'invited'
  | 'draft'
  | 'published'
  | 'pending'
  | 'new'
  | 'contacted'
  | 'converted'
  | 'visited'
  | 'joined'
  | 'closed';

const tone: Record<Status, string> = {
  active: 'bg-success-soft text-success',
  published: 'bg-success-soft text-success',
  converted: 'bg-success-soft text-success',
  expiring: 'bg-warning-soft text-warning',
  draft: 'bg-warning-soft text-warning',
  pending: 'bg-warning-soft text-warning',
  expired: 'bg-danger-soft text-danger',
  'on-hold': 'bg-brand-soft text-brand',
  contacted: 'bg-brand-soft text-brand',
  new: 'bg-brand text-white',
  ended: 'bg-line text-muted',
  suspended: 'bg-danger-soft text-danger',
  deactivated: 'bg-line text-muted',
  invited: 'bg-accent-soft text-warning',
  visited: 'bg-accent-soft text-warning',
  joined: 'bg-success-soft text-success',
  closed: 'bg-line text-muted',
};

const label: Record<Status, string> = {
  active: 'Active',
  expiring: 'Expiring soon',
  expired: 'Expired',
  'on-hold': 'On hold',
  ended: 'Ended',
  suspended: 'Suspended',
  deactivated: 'Deactivated',
  invited: 'Invite pending',
  draft: 'Draft',
  published: 'Live',
  pending: 'Pending',
  new: 'New',
  contacted: 'Contacted',
  converted: 'Converted',
  visited: 'Visited',
  joined: 'Joined',
  closed: 'Closed',
};

export function StatusPill({ status, children }: { status: Status; children?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold whitespace-nowrap',
        tone[status],
      )}
    >
      <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
      {children ?? label[status]}
    </span>
  );
}

/** Chapter role badge (FR-TEAM-004): navy pill with gold dot; leads in gold. */
export function RoleBadge({ children, lead }: { children: string; lead?: boolean }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-bold whitespace-nowrap',
        lead ? 'bg-accent text-ink' : 'bg-brand-deep text-white',
      )}
    >
      <span
        aria-hidden="true"
        className={cn('size-1.5 rounded-full', lead ? 'bg-brand-deep' : 'bg-accent')}
      />
      {children}
    </span>
  );
}

export function Tag({ children }: { children: string }) {
  return (
    <span className="inline-flex items-center rounded-chip bg-brand-soft px-2.5 py-1 text-[13px] font-semibold text-brand">
      {children}
    </span>
  );
}
