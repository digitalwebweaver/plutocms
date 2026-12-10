import type { NextRequest } from 'next/server';
import { getDb } from '@/db';
import { todayIn } from '@/lib/format';
import { getCurrentActor } from '@/server/auth/session';
import { ForbiddenError } from '@/server/rbac/require';
import { auditCsv } from '@/server/services/audit-log';

export const dynamic = 'force-dynamic';

/** FR-LT-010: CSV of the filtered audit log, President and Super Admin only (VP etc. → 403). */
export async function GET(req: NextRequest) {
  try {
    const csv = await auditCsv(
      getDb(),
      await getCurrentActor(),
      Object.fromEntries(req.nextUrl.searchParams),
    );
    return new Response(csv, {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="audit-log-${todayIn()}.csv"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (e) {
    if (e instanceof ForbiddenError) return new Response('Forbidden', { status: 403 });
    throw e;
  }
}
