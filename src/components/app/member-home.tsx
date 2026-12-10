import Link from 'next/link';
import { Card } from '@/components/ui/card';
import { Icon } from '@/components/ui/icon';
import { EmptyState } from '@/components/ui/feedback';
import { RoleBadge } from '@/components/ui/pills';
import { formatDate } from '@/lib/format';
import { MembershipCard } from './membership-card';
import { membershipPill } from './member-status';
import { greeting } from './nav';

export type OwnMembership = {
  registeredOn: string | null;
  expiresOn: string | null;
  state: { daysLeft: number; status: 'active' | 'expiring_soon' | 'expired' | 'on_hold' } | null;
} | null;

/**
 * Member Home content (FR-APP-003). Shared by /app and the LT's "Preview as member" (FR-MEM-008),
 * so the preview is exactly what the member sees. Membership card from 2C; page status joins in 3E.
 */
export function MemberHome({
  name,
  email,
  businessName,
  role,
  lead,
  membership,
  newEnquiries = 0,
}: {
  membership?: OwnMembership;
  newEnquiries?: number;
  name: string;
  email: string;
  businessName: string | null;
  role: string;
  lead: boolean;
}) {
  const first = name.replace(/^Dr\.\s*/, '').split(' ')[0];
  return (
    <>
      <div className="mb-5">
        <h1 className="text-[28px] leading-tight font-extrabold tracking-tight text-ink">
          {greeting()}, {first}
        </h1>
        {businessName && <p className="mt-1 text-muted">{businessName}</p>}
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {membership?.expiresOn && membership.state && (
          <div className="flex flex-col gap-3">
            <MembershipCard
              name={name}
              memberSince={membership.registeredOn ? formatDate(membership.registeredOn) : '–'}
              expiresOn={formatDate(membership.expiresOn)}
              daysLeft={membership.state.daysLeft}
              status={membershipPill(membership.state.status)}
            />
            {membership.state.daysLeft <= 30 && (
              <p
                role="status"
                className="rounded-input bg-accent-soft px-4 py-3 text-sm font-semibold text-warning"
              >
                {membership.state.daysLeft < 0
                  ? 'Your membership has expired. Contact the LT to renew.'
                  : 'Your membership is due for renewal. Contact the LT to renew.'}
              </p>
            )}
          </div>
        )}
        <Link
          href="/app/enquiries"
          className="flex items-center gap-4 rounded-card border border-line bg-surface p-5 shadow-sm transition-colors hover:border-brand"
        >
          <span className="relative inline-flex size-12 flex-none items-center justify-center rounded-[14px] bg-brand-soft text-2xl text-brand">
            <Icon name="inbox" />
            {newEnquiries > 0 && (
              <span aria-hidden="true" className="absolute -top-1 -right-1 size-3 rounded-full bg-accent" />
            )}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[13px] font-bold text-muted">Enquiries</span>
            <span className="block text-lg font-extrabold text-ink">
              {newEnquiries
                ? `${newEnquiries} new ${newEnquiries === 1 ? 'enquiry' : 'enquiries'}`
                : 'No new enquiries'}
            </span>
          </span>
          <Icon name="chevR" className="text-lg text-subtle" />
        </Link>
        <Card className="flex flex-col gap-3">
          <p className="text-[13px] font-bold text-muted">Signed in as</p>
          <p className="font-bold text-ink">{email}</p>
          <div>
            <RoleBadge lead={lead}>{role}</RoleBadge>
          </div>
        </Card>
        <Card>
          <EmptyState
            icon="edit"
            title="Your dashboard is on its way"
            description="Your membership card, page editor, enquiries and insights will appear here."
          />
        </Card>
      </div>
    </>
  );
}
