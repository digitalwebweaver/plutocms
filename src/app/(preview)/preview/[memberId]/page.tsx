import type { Metadata } from 'next';
import { forbidden, notFound } from 'next/navigation';
import '@/styles/site.css';
import '@/styles/site-extra.css';
import { MemberPage } from '@/components/site/member/member-page';
import { getDb } from '@/db';
import { requireActor } from '@/server/auth/session';
import { hasPermission } from '@/server/rbac/require';
import { pageData } from '@/server/services/publishing';

export const metadata: Metadata = { title: 'Preview', robots: { index: false, follow: false } };

type Props = { params: Promise<{ memberId: string }> };

/** FR-APP-005: the draft, rendered exactly like the public page. Shown inside the editor's preview frame. */
export default async function DraftPreview({ params }: Props) {
  const actor = await requireActor();
  const memberId = Number((await params).memberId) || 0;
  const db = getDb();
  if (!(await hasPermission(db, actor, 'profile.edit.own', { memberId }))) forbidden();
  const data = await pageData(db, memberId, 'draft');
  if (!data) notFound();
  // The public site's stylesheet, without its header: sticky offsets start at 0 (.site--bare).
  return (
    <div className="site site--bare">
      <MemberPage data={data} />
    </div>
  );
}
