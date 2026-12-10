import type { Metadata } from 'next';
import { AppBar, AppPage } from '@/components/app/app-shell';
import { MemberForm } from '@/components/app/member-form';
import { Card } from '@/components/ui/card';
import { getDb } from '@/db';
import { todayIn } from '@/lib/format';
import { createMemberAction } from '@/server/actions/members';
import { requirePagePermission } from '@/server/auth/session';
import { listCategories } from '@/server/services/categories';

export const metadata: Metadata = { title: 'Add member', robots: { index: false } };

/** FR-MEM-001/002: creates the login (invited), the member record and an empty draft page. */
export default async function NewMemberPage() {
  const actor = await requirePagePermission('lt', 'member.create');
  const categories = await listCategories(getDb(), actor.chapterId);
  return (
    <>
      <AppBar title="Add member" back="/lt/members" />
      <AppPage
        title="Add a member"
        subtitle="They get an invite to set a password, and an empty page to fill in."
      >
        <Card className="max-w-3xl">
          <MemberForm
            action={createMemberAction}
            categories={categories}
            values={{ registeredOn: todayIn() }}
            submitLabel="Add member"
            showInvite
          />
        </Card>
      </AppPage>
    </>
  );
}
