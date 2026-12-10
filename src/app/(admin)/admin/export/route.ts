import { getDb } from '@/db';
import { todayIn } from '@/lib/format';
import { getCurrentActor } from '@/server/auth/session';
import { ForbiddenError } from '@/server/rbac/require';
import { exportAllData } from '@/server/services/data-export';

export const dynamic = 'force-dynamic';

/** FR-SET-011: every table as CSV in one ZIP. Super Admin only (others → 403); audited. */
export async function GET() {
  try {
    const { zip } = await exportAllData(getDb(), await getCurrentActor());
    return new Response(new Uint8Array(zip), {
      headers: {
        'Content-Type': 'application/zip',
        'Content-Disposition': `attachment; filename="lvb-pluto-data-${todayIn()}.zip"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (e) {
    if (e instanceof ForbiddenError) return new Response('Forbidden', { status: 403 });
    throw e;
  }
}
