import 'server-only';
import { navFor, NAV_PERMISSIONS, type Nav, type NavPermission } from '@/components/app/nav';
import { getDb } from '@/db';
import type { Actor } from '@/server/auth/actor';
import { hasPermission } from '@/server/rbac/require';
import { pendingCount } from '@/server/services/approvals';
import { newEnquiryCount } from '@/server/services/enquiries';
import { newVisitorCount } from '@/server/services/visitors';

/** Navigation for the signed-in person: the areas they may open and the count badges (plan/11 §3). */
export async function loadNav(actor: Actor): Promise<Nav> {
  const db = getDb();
  const lead = actor.isSuperAdmin || actor.ltRoles.length > 0;
  const allowed = lead
    ? await Promise.all(NAV_PERMISSIONS.map(async (p) => ((await hasPermission(db, actor, p)) ? p : null)))
    : [];
  const can = new Set(allowed.filter((p): p is NavPermission => p !== null));
  const [approvals, visitors, enquiries] = await Promise.all([
    can.has('approval.act') ? pendingCount(db, actor) : 0,
    can.has('enquiry.visitor.manage') ? newVisitorCount(db, actor.chapterId) : 0,
    actor.memberId ? newEnquiryCount(db, actor.memberId) : 0,
  ]);
  return navFor(actor, { can, counts: { approvals, visitors, enquiries } });
}
