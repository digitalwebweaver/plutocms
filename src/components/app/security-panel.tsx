import Link from 'next/link';
import type { Route } from 'next';
import { and, desc, eq, gt } from 'drizzle-orm';
import { buttonClass } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Icon } from '@/components/ui/icon';
import { StatusPill } from '@/components/ui/pills';
import { getDb } from '@/db';
import { sessions } from '@/db/schema';
import { formatDateTime } from '@/lib/format';
import type { Actor } from '@/server/auth/actor';
import { describeDevice, maskIp } from '@/server/auth/device';
import { getSession } from '@/server/auth/session';
import { getSetting } from '@/server/settings';
import {
  ChangeEmailForm,
  ChangePasswordForm,
  DisableTwoFactor,
  RevokeOthersButton,
  RevokeSessionButton,
} from './security-forms';

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <Card className="flex flex-col gap-4">
      <div>
        <h2 className="text-lg font-bold text-ink">{title}</h2>
        {description && <p className="mt-0.5 text-sm text-muted">{description}</p>}
      </div>
      {children}
    </Card>
  );
}

/** Account security (FR-AUTH-010/016): password, 2FA, devices, email. Used on /app and /admin. */
export async function SecurityPanel({
  actor,
  path,
  passwordChanged,
}: {
  actor: Actor;
  path: string;
  passwordChanged?: boolean;
}) {
  const db = getDb();
  const [current, devices, required, minLength] = await Promise.all([
    getSession(),
    db
      .select()
      .from(sessions)
      .where(and(eq(sessions.userId, actor.userId), gt(sessions.expiresAt, new Date())))
      .orderBy(desc(sessions.updatedAt)),
    getSetting(db, actor.chapterId, 'access', 'ltTwoFactorRequired'),
    getSetting(db, actor.chapterId, 'security', 'passwordMinLength'),
  ]);
  const privileged = actor.isSuperAdmin || actor.ltRoles.length > 0;
  const canTurnOff = !(required && privileged);

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <Section title="Password" description="Changing it logs you out on your other devices.">
        {passwordChanged && (
          <p
            role="status"
            className="rounded-input bg-success-soft px-4 py-3 text-sm font-semibold text-success"
          >
            Password changed. You’ve been logged out on your other devices.
          </p>
        )}
        <ChangePasswordForm minLength={minLength} path={path} />
      </Section>

      <div className="flex flex-col gap-4">
        <Section
          title="Two-step verification"
          description="A code from an authenticator app when you log in with your password."
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <StatusPill status={actor.twoFactorEnabled ? 'active' : 'pending'}>
              {actor.twoFactorEnabled ? 'On' : 'Off'}
            </StatusPill>
            {actor.twoFactorEnabled ? (
              canTurnOff ? (
                <DisableTwoFactor />
              ) : (
                <p className="text-[13px] text-muted">Required for your role.</p>
              )
            ) : (
              <Link
                href={`/login/2fa/setup?next=${encodeURIComponent(path)}` as Route}
                className={buttonClass('primary', 'sm')}
              >
                Turn on
              </Link>
            )}
          </div>
        </Section>

        <Section title="Login email" description={`You log in with ${actor.email}.`}>
          <ChangeEmailForm />
        </Section>
      </div>

      <div className="lg:col-span-2">
        <Section title="Devices" description="Where your account is logged in now.">
          <ul className="divide-y divide-line">
            {devices.map((s) => {
              const device = describeDevice(s.userAgent);
              const here = s.id === current?.session.id;
              return (
                <li key={s.id} className="flex items-center gap-3 py-3">
                  <span className="inline-flex size-10 flex-none items-center justify-center rounded-chip bg-brand-soft text-lg text-brand">
                    <Icon name={/Android|iOS/.test(device) ? 'phone' : 'globe'} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-2 font-semibold text-ink">
                      {device}
                      {here && <StatusPill status="active">This device</StatusPill>}
                    </span>
                    <span className="block text-[13px] text-muted">
                      Signed in {formatDateTime(s.createdAt)} · network {maskIp(s.ipAddress)}
                    </span>
                  </span>
                  {!here && <RevokeSessionButton sessionId={s.id} device={device} />}
                </li>
              );
            })}
          </ul>
          {devices.length > 1 && (
            <div>
              <RevokeOthersButton />
            </div>
          )}
        </Section>
      </div>
    </div>
  );
}
