'use client';

import type { Route } from 'next';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { Button, buttonClass } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { BottomSheet, Dialog } from '@/components/ui/overlay';
import { StatusPill } from '@/components/ui/pills';
import { toast } from '@/components/ui/toast';
import { publishAction, restoreVersionAction } from '@/server/actions/page';

const TITLES: Record<string, string> = {
  hero: 'Hero',
  quick_actions: 'Quick actions',
  about_business: 'About the business',
  about_member: 'About you',
  services: 'Products and services',
  contact: 'Contact and location',
};

/** Page status, Preview and Publish (FR-APP-005/006). Sticky above the tab bar on phones. */
export function PublishBar({
  memberId,
  base,
  live,
  changed,
  pendingApproval,
}: {
  memberId: number;
  base: string;
  live: boolean;
  changed: boolean;
  pendingApproval: boolean;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [problems, setProblems] = useState<{ section: string; message: string }[] | null>(null);
  const status = pendingApproval
    ? { pill: 'pending' as const, text: 'Waiting for LT approval' }
    : live && !changed
      ? { pill: 'published' as const, text: 'Live, up to date' }
      : live
        ? { pill: 'draft' as const, text: 'Live · changes not published' }
        : { pill: 'draft' as const, text: 'Draft · not published yet' };

  const doPublish = () =>
    start(async () => {
      const res = await publishAction(memberId);
      if (res.status === 'invalid') setProblems(res.problems);
      else if (res.status === 'error') toast(res.error, 'error');
      else {
        navigator.vibrate?.(10);
        toast(res.status === 'pending' ? 'Sent to the LT for approval.' : 'Your page is live.');
        router.refresh();
      }
    });

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <StatusPill status={status.pill}>{status.text}</StatusPill>
        <Link href={`${base}/versions` as Route} className="text-sm font-semibold text-brand hover:underline">
          Version history
        </Link>
      </div>
      <div className="sticky bottom-[calc(72px+var(--sab))] z-20 -mx-4 flex gap-2 border-t border-line bg-surface/95 px-4 py-3 backdrop-blur lg:static lg:mx-0 lg:rounded-card lg:border lg:py-3">
        <Link href={`${base}/preview` as Route} className={buttonClass('secondary')}>
          <Icon name="eye" /> Preview
        </Link>
        <Button
          className="flex-1 lg:flex-none"
          loading={pending}
          onClick={doPublish}
          disabled={pendingApproval && !changed}
        >
          <Icon name="share" /> {live ? 'Publish changes' : 'Publish my page'}
        </Button>
      </div>
      <BottomSheet
        open={!!problems}
        onClose={() => setProblems(null)}
        title="A few things before you publish"
        description="Nothing was published. Finish these and try again."
      >
        <ul className="flex flex-col divide-y divide-line" aria-label="Before you publish">
          {problems?.map((p, i) => (
            <li key={i} className="flex items-center gap-3 py-3">
              <Icon name="alert" className="flex-none text-warning" />
              <span className="min-w-0 flex-1">
                <span className="block text-[13px] font-bold text-muted">
                  {TITLES[p.section] ?? p.section}
                </span>
                <span className="block text-ink">{p.message}</span>
              </span>
              <Link href={`${base}/${p.section}` as Route} className={buttonClass('secondary', 'sm')}>
                Go to section
              </Link>
            </li>
          ))}
        </ul>
      </BottomSheet>
    </>
  );
}

/** FR-APP-008: restore a published version as the draft. */
export function RestoreButton({
  memberId,
  versionId,
  label,
}: {
  memberId: number;
  versionId: number;
  label: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  return (
    <>
      <Button size="sm" variant="secondary" onClick={() => setOpen(true)}>
        Restore
      </Button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title={`Restore the version from ${label}?`}
        description="It replaces your current draft. Your live page doesn’t change until you publish."
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button
              loading={pending}
              onClick={() =>
                start(async () => {
                  const res = await restoreVersionAction(memberId, versionId);
                  setOpen(false);
                  toast(
                    res.ok
                      ? 'Restored to your draft. Publish when ready.'
                      : (res.error ?? 'Couldn’t restore'),
                    res.ok ? 'success' : 'error',
                  );
                  router.refresh();
                })
              }
            >
              Restore to draft
            </Button>
          </>
        }
      >
        {null}
      </Dialog>
    </>
  );
}
