import type { Status } from '@/components/ui/pills';

/** Pill for a member: "Invite pending" while the account isn't set up, otherwise the member status. */
export function memberPill(status: string, accountStatus: string): Status {
  if (accountStatus === 'invited' && status === 'active') return 'invited';
  const map: Record<string, Status> = {
    active: 'active',
    on_hold: 'on-hold',
    suspended: 'suspended',
    deactivated: 'deactivated',
  };
  return map[status] ?? 'active';
}

/** Pill for a membership status (FR-MSHIP-003). */
export function membershipPill(status: 'active' | 'expiring_soon' | 'expired' | 'on_hold') {
  return ({ active: 'active', expiring_soon: 'expiring', expired: 'expired', on_hold: 'on-hold' } as const)[
    status
  ];
}
