import { and, count, eq, isNull } from 'drizzle-orm';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Icon } from '@/components/ui/icon';
import { userNotifications } from '@/db/schema';
import { AppBar } from '@/components/app/app-shell';
import { LogoutButton } from '@/components/app/logout-button';
import { MemberHome } from '@/components/app/member-home';
import { roleLabel } from '@/server/auth/actor';
import { getDb } from '@/db';
import { requireArea } from '@/server/auth/session';
import { getMembership } from '@/server/services/membership';
import { newEnquiryCount } from '@/server/services/enquiries';

export const metadata: Metadata = { title: 'Home', robots: { index: false } };

/** Member Home (FR-APP-003). Membership card (2C); page status joins in 3E. */
export default async function MemberHomePage() {
  const actor = await requireArea('app');
  const membership = actor.memberId ? await getMembership(getDb(), actor, actor.memberId) : null;
  const newEnquiries = actor.memberId ? await newEnquiryCount(getDb(), actor.memberId) : 0;
  const [{ n: unread } = { n: 0 }] = await getDb()
    .select({ n: count() })
    .from(userNotifications)
    .where(and(eq(userNotifications.userId, actor.userId), isNull(userNotifications.readAt)));
  return (
    <>
      <AppBar
        title="Home"
        actions={
          <>
            <Link
              href="/app/notifications"
              aria-label={unread ? `Notifications, ${unread} unread` : 'Notifications'}
              className="relative inline-flex size-11 items-center justify-center rounded-full text-xl text-brand hover:bg-tint"
            >
              <Icon name="bell" />
              {unread > 0 && (
                <span aria-hidden="true" className="absolute top-2 right-2 size-2.5 rounded-full bg-accent" />
              )}
            </Link>
            <LogoutButton />
          </>
        }
      />
      <main className="mx-auto w-full max-w-[1100px] flex-1 px-4 pt-4 pb-8 lg:px-8 lg:pt-8">
        <MemberHome
          name={actor.name}
          email={actor.email}
          businessName={actor.businessName}
          role={roleLabel(actor)}
          lead={actor.ltRoles.length > 0}
          membership={membership}
          newEnquiries={newEnquiries}
        />
      </main>
    </>
  );
}
