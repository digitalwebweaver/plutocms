import type { Metadata } from 'next';
import { AppBar, AppPage } from '@/components/app/app-shell';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/feedback';
import { getDb } from '@/db';
import { requirePagePermission } from '@/server/auth/session';
import { getChapter } from '@/server/chapter';
import { approvalQueue } from '@/server/services/approvals';
import { ApprovalCard } from './approval-card';

export const metadata: Metadata = { title: 'Approvals', robots: { index: false } };

/** FR-LT-001/003: page addresses, first publishes and testimonials waiting for the LT. */
export default async function ApprovalsPage() {
  const actor = await requirePagePermission('lt', 'approval.act');
  const [items, chapter] = await Promise.all([approvalQueue(getDb(), actor), getChapter()]);
  return (
    <>
      <AppBar title="Approvals" back="/lt" />
      <AppPage
        title="Approvals"
        subtitle={items.length ? `${items.length} waiting, oldest first.` : 'Nothing waiting.'}
      >
        <div className="flex max-w-3xl flex-col gap-4">
          {items.length === 0 ? (
            <Card>
              <EmptyState
                icon="check"
                title="All caught up"
                description="New page addresses, first publishes and testimonials appear here."
              />
            </Card>
          ) : (
            items.map((i) => (
              <ApprovalCard
                key={i.key}
                item={i}
                domain={chapter?.domain ?? 'lvbpluto.com'}
                isSelf={i.memberId === actor.memberId}
              />
            ))
          )}
        </div>
      </AppPage>
    </>
  );
}
