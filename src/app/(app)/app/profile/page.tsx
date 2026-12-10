import type { Metadata, Route } from 'next';
import { AppBar, AppPage } from '@/components/app/app-shell';
import { Card } from '@/components/ui/card';
import { Icon } from '@/components/ui/icon';
import { ListGroup, ListRow } from '@/components/ui/list-group';
import { RoleBadge } from '@/components/ui/pills';
import { logoutAction } from '@/server/actions/auth';
import { roleLabel } from '@/server/auth/actor';
import { requireArea } from '@/server/auth/session';
import { AvatarEditor } from '@/components/app/avatar-editor';
import { getDb } from '@/db';
import { draftHeroImages } from '@/server/services/profiles';

export const metadata: Metadata = { title: 'Profile', robots: { index: false } };

/** Profile tab (FR-APP-015). 1E: account + security; slug, notifications and data export come later. */
export default async function ProfilePage() {
  const actor = await requireArea('app');
  const hero = actor.memberId ? await draftHeroImages(getDb(), actor.memberId) : {};
  return (
    <>
      <AppBar title="Profile" />
      <AppPage title={actor.name} subtitle={actor.businessName ?? undefined}>
        <div className="flex max-w-xl flex-col gap-5">
          <Card className="flex flex-col gap-4">
            {actor.memberId && (
              <AvatarEditor memberId={actor.memberId} name={actor.name} avatar={hero.avatar} />
            )}
            <span className="min-w-0">
              <span className="block truncate font-bold text-ink">{actor.email}</span>
              <RoleBadge lead={actor.ltRoles.length > 0}>{roleLabel(actor)}</RoleBadge>
            </span>
          </Card>
          <ListGroup title="My page">
            <ListRow
              icon="link"
              label="Page address"
              description="Your link, e.g. lvbpluto.com/your-business"
              href="/app/profile/slug"
            />
            <ListRow
              icon="share"
              label="Share & QR code"
              description="Link, QR code and share images"
              href="/app/share"
            />
          </ListGroup>
          <ListGroup title="Account">
            <ListRow
              icon="bell"
              label="Notifications"
              description="Push on this device, announcement emails"
              href="/app/notifications"
            />
            <ListRow
              icon="lock"
              label="Security"
              description="Password, two-step verification, devices"
              href="/app/profile/security"
            />
            <ListRow
              icon="list"
              label="My activity"
              description="Logins and changes to your account and page"
              href="/app/profile/activity"
            />
            {actor.memberId && (
              <ListRow
                icon="download"
                label="Your data"
                description="Download everything we hold, or ask for deletion"
                href={'/app/profile/data' as Route}
              />
            )}
          </ListGroup>
          <form action={logoutAction}>
            <button
              type="submit"
              className="flex min-h-14 w-full items-center gap-3 rounded-card border border-line bg-surface px-4 text-left font-semibold text-danger hover:bg-danger-soft/40"
            >
              <span className="inline-flex size-9 items-center justify-center rounded-chip bg-danger-soft text-lg">
                <Icon name="logout" />
              </span>
              Log out
            </button>
          </form>
        </div>
      </AppPage>
    </>
  );
}
