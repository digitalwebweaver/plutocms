'use client';

import Link from 'next/link';
import type { Route } from 'next';
import { useState, useTransition } from 'react';
import { InviteLinkButton } from '@/components/app/invite-link';
import { Button, buttonClass } from '@/components/ui/button';
import { Field, Input, Textarea } from '@/components/ui/field';
import { Icon } from '@/components/ui/icon';
import { Dialog } from '@/components/ui/overlay';
import { toast } from '@/components/ui/toast';
import {
  anonymiseMemberAction,
  sendInviteAction,
  sendResetAction,
  setMemberStatusAction,
} from '@/server/actions/members';
import type { MemberStatus } from '@/server/services/members';

const CHANGES: Record<
  string,
  { to: MemberStatus; label: string; tone: 'secondary' | 'destructive'; confirm: string }[]
> = {
  active: [
    {
      to: 'on_hold',
      label: 'Put on hold',
      tone: 'secondary',
      confirm: 'They keep their login and page while on hold.',
    },
    {
      to: 'suspended',
      label: 'Suspend',
      tone: 'destructive',
      confirm: 'They’re logged out everywhere and can’t log in. Their page will be hidden.',
    },
    {
      to: 'deactivated',
      label: 'Deactivate',
      tone: 'destructive',
      confirm:
        'For a member who has left. They’re logged out, their page is hidden and all data is kept. Reactivate them if they rejoin.',
    },
  ],
  on_hold: [
    { to: 'active', label: 'Reactivate', tone: 'secondary', confirm: 'Back to a full active member.' },
    {
      to: 'suspended',
      label: 'Suspend',
      tone: 'destructive',
      confirm: 'They’re logged out everywhere and can’t log in.',
    },
    {
      to: 'deactivated',
      label: 'Deactivate',
      tone: 'destructive',
      confirm: 'For a member who has left. Data is kept.',
    },
  ],
  suspended: [
    {
      to: 'active',
      label: 'Reactivate',
      tone: 'secondary',
      confirm: 'They can log in again and everything comes back.',
    },
    {
      to: 'deactivated',
      label: 'Deactivate',
      tone: 'destructive',
      confirm: 'For a member who has left. Data is kept.',
    },
  ],
  deactivated: [
    {
      to: 'active',
      label: 'Reactivate',
      tone: 'secondary',
      confirm: 'Welcome back: login, page and history are restored.',
    },
  ],
};

export function MemberActions({
  memberId,
  name,
  status,
  accountStatus,
  isSelf,
  canErase = false,
}: {
  memberId: number;
  name: string;
  status: string;
  accountStatus: string;
  isSelf: boolean;
  /** Super Admin only (NFR-COMP-002). */
  canErase?: boolean;
}) {
  const [erase, setErase] = useState(false);
  const [typed, setTyped] = useState('');
  const [pending, start] = useTransition();
  const [change, setChange] = useState<(typeof CHANGES)['active'][number] | null>(null);
  const [reason, setReason] = useState('');
  const run = (fn: () => Promise<{ ok?: boolean; message?: string; error?: string }>) =>
    start(async () => {
      const res = await fn();
      toast(res.message ?? res.error ?? 'Done', res.ok ? 'success' : 'error');
      setChange(null);
      setReason('');
    });
  const canInvite = accountStatus === 'invited' && (status === 'active' || status === 'on_hold');

  return (
    <div className="flex flex-wrap gap-2">
      {canInvite && <InviteLinkButton memberId={memberId} variant="primary" />}
      {canInvite && (
        <Button
          size="sm"
          variant="secondary"
          loading={pending}
          onClick={() => run(() => sendInviteAction(memberId))}
        >
          <Icon name="mail" /> Email invite
        </Button>
      )}
      {accountStatus === 'active' && (
        <Button
          size="sm"
          variant="secondary"
          loading={pending}
          onClick={() => run(() => sendResetAction(memberId))}
        >
          <Icon name="lock" /> Send password reset
        </Button>
      )}
      <Link href={`/lt/members/${memberId}/page` as Route} className={buttonClass('primary', 'sm')}>
        <Icon name="edit" /> Edit page
      </Link>
      <Link href={`/lt/members/${memberId}/slug` as Route} className={buttonClass('secondary', 'sm')}>
        <Icon name="link" /> Page address
      </Link>
      <Link href={`/lt/members/${memberId}/preview` as Route} className={buttonClass('secondary', 'sm')}>
        <Icon name="eye" /> Preview as member
      </Link>
      {!isSelf &&
        (CHANGES[status] ?? []).map((c) => (
          <Button
            key={c.to}
            size="sm"
            variant={c.tone === 'destructive' ? 'ghost' : 'secondary'}
            onClick={() => setChange(c)}
          >
            {c.label}
          </Button>
        ))}
      {canErase && !isSelf && (
        <>
          <a href={`/app/profile/export?member=${memberId}`} download className={buttonClass('ghost', 'sm')}>
            <Icon name="download" /> Download data
          </a>
          <Button size="sm" variant="ghost" className="text-danger" onClick={() => setErase(true)}>
            <Icon name="trash" /> Delete member data
          </Button>
        </>
      )}

      <Dialog
        open={erase}
        onClose={() => setErase(false)}
        title={`Delete ${name}’s data?`}
        description="Removes their page, photos, documents, enquiries and login for good. The activity log keeps “Deleted member”. This can’t be undone."
        footer={
          <>
            <Button variant="secondary" onClick={() => setErase(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              loading={pending}
              disabled={typed.trim().toLowerCase() !== name.trim().toLowerCase()}
              onClick={() =>
                start(async () => {
                  const res = await anonymiseMemberAction(memberId, typed);
                  toast(res.message ?? res.error ?? 'Done', res.ok ? 'success' : 'error');
                  if (res.ok) setErase(false);
                })
              }
            >
              Delete for good
            </Button>
          </>
        }
      >
        <Field id="erase-name" label={`Type “${name}” to confirm`}>
          <Input
            id="erase-name"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            autoComplete="off"
          />
        </Field>
      </Dialog>

      <Dialog
        open={!!change}
        onClose={() => setChange(null)}
        title={change ? `${change.label} ${name}?` : ''}
        description={change?.confirm}
        footer={
          <>
            <Button variant="secondary" onClick={() => setChange(null)}>
              Cancel
            </Button>
            <Button
              variant={change?.tone === 'destructive' ? 'destructive' : 'primary'}
              loading={pending}
              onClick={() =>
                change && run(() => setMemberStatusAction(memberId, change.to, reason || undefined))
              }
            >
              {change?.label}
            </Button>
          </>
        }
      >
        <Field id="status-reason" label="Reason" optional hint="Kept in the activity log.">
          <Textarea
            id="status-reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            maxLength={300}
            className="min-h-20"
          />
        </Field>
      </Dialog>
    </div>
  );
}
