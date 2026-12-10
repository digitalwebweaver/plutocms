'use client';

import type { Route } from 'next';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { Button, buttonClass } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field, Textarea } from '@/components/ui/field';
import { Icon } from '@/components/ui/icon';
import { BottomSheet } from '@/components/ui/overlay';
import { toast } from '@/components/ui/toast';
import { decideAction } from '@/server/actions/slugs';
import type { QueueItem } from '@/server/services/approvals';

const KIND = {
  slug: { label: 'Page address', icon: 'link' },
  first_publish: { label: 'First publish', icon: 'share' },
  testimonial: { label: 'Testimonial', icon: 'quote' },
} as const;

/** One queue item with explicit Approve / Reject (no swipe: avoids accidental approvals, plan/11). */
export function ApprovalCard({ item, domain, isSelf }: { item: QueueItem; domain: string; isSelf: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState('');
  const act = (approve: boolean) =>
    start(async () => {
      const res = await decideAction({
        kind: item.kind,
        id: item.id,
        approve,
        reason: approve ? undefined : reason,
      });
      if (res.ok) {
        navigator.vibrate?.(10);
        toast(res.message ?? 'Done');
        setRejecting(false);
        router.refresh();
      } else toast(res.error ?? 'Couldn’t save', 'error');
    });
  const k = KIND[item.kind];

  return (
    <Card className="flex flex-col gap-4">
      <div className="flex items-start gap-3">
        <span className="inline-flex size-10 flex-none items-center justify-center rounded-chip bg-brand-soft text-lg text-brand">
          <Icon name={k.icon} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[13px] font-bold text-muted">{k.label}</p>
          <p className="font-bold text-ink">
            {item.memberName} <span className="font-medium text-muted">· {item.businessName}</span>
          </p>
        </div>
      </div>
      {item.slug && (
        <div className="grid grid-cols-1 gap-2 rounded-card bg-tint p-3 text-sm sm:grid-cols-2">
          <p>
            <span className="block text-[12.5px] font-semibold text-muted">Now</span>
            <b className="break-all text-ink">
              {item.slug.from ? `${domain}/${item.slug.from}` : `${domain}/m/${item.memberId}`}
            </b>
          </p>
          <p>
            <span className="block text-[12.5px] font-semibold text-muted">Requested</span>
            <b className="break-all text-brand">
              {domain}/{item.slug.to}
            </b>
          </p>
        </div>
      )}
      {item.testimonial && (
        <blockquote className="rounded-card bg-tint p-4 text-ink">
          “{item.testimonial.quote}”
          <footer className="mt-2 text-sm font-semibold text-muted">
            {item.testimonial.authorName}
            {item.testimonial.company ? `, ${item.testimonial.company}` : ''}
            {item.testimonial.rating ? ` · ${'★'.repeat(item.testimonial.rating)}` : ''}
          </footer>
        </blockquote>
      )}
      {item.kind === 'first_publish' && (
        <Link
          href={`/lt/members/${item.memberId}/page/preview` as Route}
          className={buttonClass('secondary', 'sm') + ' self-start'}
        >
          <Icon name="eye" /> Preview the page
        </Link>
      )}
      {isSelf ? (
        <p className="text-sm font-semibold text-muted">
          This is your own request: another LT member approves it.
        </p>
      ) : (
        <div className="flex flex-wrap gap-2">
          <Button loading={pending} onClick={() => act(true)}>
            <Icon name="check" /> Approve
          </Button>
          <Button variant="secondary" disabled={pending} onClick={() => setRejecting(true)}>
            Reject
          </Button>
        </div>
      )}
      <BottomSheet
        open={rejecting}
        onClose={() => setRejecting(false)}
        title="Reject this request?"
        description="The member sees your reason and can try again."
        footer={
          <Button block variant="destructive" loading={pending} onClick={() => act(false)}>
            Reject
          </Button>
        }
      >
        <Field id={`reason-${item.key}`} label="Reason" optional>
          <Textarea
            id={`reason-${item.key}`}
            value={reason}
            maxLength={500}
            className="min-h-24"
            onChange={(e) => setReason(e.target.value)}
          />
        </Field>
      </BottomSheet>
    </Card>
  );
}
