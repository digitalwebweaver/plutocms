import { StatusPill, type Status } from '@/components/ui/pills';

/**
 * Wallet-style membership card for the member's Home (FR-APP-003, FR-MSHIP-006).
 * Shown only to the member themself; never on public pages (FR-MSHIP-004).
 */
export function MembershipCard({
  name,
  memberSince,
  expiresOn,
  daysLeft,
  termDays = 365,
  status,
}: {
  name: string;
  memberSince: string;
  expiresOn: string;
  daysLeft: number;
  termDays?: number;
  status: Extract<Status, 'active' | 'expiring' | 'expired' | 'on-hold'>;
}) {
  const r = 26;
  const c = 2 * Math.PI * r;
  const frac = Math.min(Math.max(daysLeft / termDays, 0), 1);
  return (
    <div className="relative overflow-hidden rounded-sheet bg-grad-deep p-5 text-white shadow-brand">
      <div
        aria-hidden="true"
        className="absolute -top-16 -right-10 size-48 rounded-full bg-sky/15 blur-2xl"
      />
      <div className="relative flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-xs font-bold tracking-wide text-on-dark">LVB Pluto membership</p>
          <p className="mt-1 truncate text-xl font-extrabold">{name}</p>
          <p className="mt-0.5 text-sm text-on-dark">Member since {memberSince}</p>
        </div>
        <div className="relative size-16 flex-none" role="img" aria-label={`${daysLeft} days left`}>
          <svg viewBox="0 0 64 64" className="size-16 -rotate-90" aria-hidden="true">
            <circle
              cx="32"
              cy="32"
              r={r}
              fill="none"
              stroke="currentColor"
              strokeOpacity=".18"
              strokeWidth="6"
            />
            <circle
              cx="32"
              cy="32"
              r={r}
              fill="none"
              stroke="var(--color-accent)"
              strokeWidth="6"
              strokeLinecap="round"
              strokeDasharray={c}
              strokeDashoffset={c * (1 - frac)}
            />
          </svg>
          <span className="absolute inset-0 flex flex-col items-center justify-center leading-none">
            <span className="text-lg font-extrabold tabular-nums">{Math.max(daysLeft, 0)}</span>
            <span className="text-[10px] font-semibold text-on-dark">days</span>
          </span>
        </div>
      </div>
      <div className="relative mt-5 flex items-center justify-between gap-3">
        <div>
          <p className="text-xs text-on-dark">Valid until</p>
          <p className="font-bold tabular-nums">{expiresOn}</p>
        </div>
        <StatusPill status={status} />
      </div>
    </div>
  );
}
