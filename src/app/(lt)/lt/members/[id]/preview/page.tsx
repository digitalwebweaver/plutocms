import type { Metadata, Route } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { AppBar } from '@/components/app/app-shell';
import { MemberHome } from '@/components/app/member-home';
import { Icon } from '@/components/ui/icon';
import { getDb } from '@/db';
import { getActor, roleLabel } from '@/server/auth/actor';
import { requirePagePermission } from '@/server/auth/session';
import { getMember } from '@/server/services/members';
import { getMembership } from '@/server/services/membership';
import { newEnquiryCount } from '@/server/services/enquiries';

export const metadata: Metadata = { title: 'Preview as member', robots: { index: false } };

type Props = { params: Promise<{ id: string }> };

/**
 * Preview as member (FR-MEM-008): the member's own Home, read-only. The whole preview is `inert`
 * (native: no clicks, focus or typing inside), so nothing can be done on their behalf.
 */
export default async function PreviewPage({ params }: Props) {
  const actor = await requirePagePermission('lt', 'profile.edit.any');
  const { id } = await params;
  const db = getDb();
  const member = await getMember(db, actor.chapterId, Number(id) || 0);
  if (!member) notFound();
  const them = await getActor(db, member.userId);
  // As the member: their permissions and the chapter's "members see own dates" setting apply.
  const membership = them ? await getMembership(db, them, member.id) : null;

  return (
    <>
      <AppBar title={`Preview: ${member.name}`} back={`/lt/members/${member.id}` as Route} />
      <div className="mx-auto w-full max-w-[1100px] px-4 pt-4 lg:px-8">
        <p
          role="status"
          className="flex items-center gap-3 rounded-card bg-accent-soft px-4 py-3 text-sm font-semibold text-warning"
        >
          <Icon name="eye" className="flex-none text-lg" />
          <span className="flex-1">
            Preview as {member.name}. This is what they see. Actions are disabled.
          </span>
          <Link href={`/lt/members/${member.id}` as Route} className="font-bold underline">
            Exit preview
          </Link>
        </p>
      </div>
      <main
        inert
        aria-label={`Preview of ${member.name}’s Home`}
        data-preview
        className="mx-auto w-full max-w-[1100px] flex-1 px-4 pt-5 pb-8 opacity-95 lg:px-8"
      >
        <div className="mb-4 flex justify-end">
          <button
            type="button"
            disabled
            className="inline-flex min-h-11 items-center gap-2 rounded-full px-3 text-sm font-bold text-muted"
          >
            <Icon name="logout" className="text-lg" /> Log out
          </button>
        </div>
        <MemberHome
          name={member.name}
          email={member.email}
          businessName={member.businessName}
          role={them ? roleLabel(them) : 'Member'}
          lead={!!them?.ltRoles.length}
          membership={membership}
          newEnquiries={await newEnquiryCount(db, member.id)}
        />
      </main>
    </>
  );
}
