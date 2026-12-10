import { and, desc, eq, isNull } from 'drizzle-orm';
import type { Metadata, Route } from 'next';
import Link from 'next/link';
import { AppBar, AppPage } from '@/components/app/app-shell';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/feedback';
import { getDb } from '@/db';
import { userNotifications, users } from '@/db/schema';
import { getEnv } from '@/lib/env';
import { formatDateTime } from '@/lib/format';
import { cn } from '@/lib/cn';
import { requireArea } from '@/server/auth/session';
import { NotificationSettings } from './settings';

export const metadata: Metadata = { title: 'Notifications', robots: { index: false } };

/** In-app notifications (FR-APP-016, FR-LT-005) and notification settings. Opening the list marks it read. */
export default async function NotificationsPage() {
  const actor = await requireArea('app');
  const db = getDb();
  const [items, [prefs]] = await Promise.all([
    db
      .select()
      .from(userNotifications)
      .where(eq(userNotifications.userId, actor.userId))
      .orderBy(desc(userNotifications.createdAt), desc(userNotifications.id))
      .limit(100),
    db.select({ announcementEmails: users.announcementEmails }).from(users).where(eq(users.id, actor.userId)),
  ]);
  await db
    .update(userNotifications)
    .set({ readAt: new Date() })
    .where(and(eq(userNotifications.userId, actor.userId), isNull(userNotifications.readAt)));

  return (
    <>
      <AppBar title="Notifications" back="/app" />
      <AppPage title="Notifications">
        <div className="flex max-w-2xl flex-col gap-5">
          <Card>
            <NotificationSettings
              vapidKey={getEnv().VAPID_PUBLIC_KEY ?? null}
              announcementEmails={prefs?.announcementEmails ?? true}
            />
          </Card>
          {items.length === 0 ? (
            <Card>
              <EmptyState
                icon="bell"
                title="Nothing yet"
                description="Approvals, LT updates and chapter announcements appear here."
              />
            </Card>
          ) : (
            <ul className="flex flex-col gap-2" aria-label="Notifications">
              {items.map((n) => {
                const inner = (
                  <>
                    <span
                      aria-hidden="true"
                      className={cn(
                        'mt-2 size-2 flex-none rounded-full',
                        n.readAt ? 'bg-transparent' : 'bg-accent',
                      )}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline justify-between gap-3">
                        <span className="font-bold text-ink">{n.title}</span>
                        <time className="flex-none text-[12.5px] text-muted tabular-nums">
                          {formatDateTime(n.createdAt)}
                        </time>
                      </span>
                      {n.body && (
                        <span className="mt-0.5 block text-sm whitespace-pre-line text-muted">{n.body}</span>
                      )}
                    </span>
                  </>
                );
                const cls = 'flex items-start gap-3 rounded-card border border-line bg-surface p-4';
                return (
                  <li key={n.id}>
                    {n.link && !n.link.startsWith('/app/notifications') ? (
                      <Link href={n.link as Route} className={cn(cls, 'hover:border-brand')}>
                        {inner}
                      </Link>
                    ) : (
                      <div className={cls}>{inner}</div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </AppPage>
    </>
  );
}
