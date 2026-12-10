import type { NextRequest } from 'next/server';
import { getDb } from '@/db';
import { todayIn } from '@/lib/format';
import { getCurrentActor } from '@/server/auth/session';
import { ForbiddenError } from '@/server/rbac/require';
import { exportMemberData, MemberDataError } from '@/server/services/member-data';

export const dynamic = 'force-dynamic';

/** NFR-COMP-002: JSON of everything held about a member. Own data; `?member=<id>` for the Super Admin. */
export async function GET(req: NextRequest) {
  const actor = await getCurrentActor();
  const id = Number(req.nextUrl.searchParams.get('member')) || actor?.memberId || 0;
  try {
    const data = await exportMemberData(getDb(), actor, id);
    return new Response(JSON.stringify(data, null, 2), {
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Disposition': `attachment; filename="lvb-pluto-my-data-${todayIn()}.json"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (e) {
    if (e instanceof ForbiddenError) return new Response('Forbidden', { status: 403 });
    if (e instanceof MemberDataError) return new Response(e.message, { status: 404 });
    throw e;
  }
}
