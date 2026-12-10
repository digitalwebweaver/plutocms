import type { Route } from 'next';
import { AppBar, AppPage } from '@/components/app/app-shell';
import { EditingBanner } from '@/components/editor/autosave';
import { Card } from '@/components/ui/card';
import { StatusPill } from '@/components/ui/pills';
import { getDb } from '@/db';
import type { Actor } from '@/server/auth/actor';
import { getChapter } from '@/server/chapter';
import { slugStatus } from '@/server/services/slugs';
import { SlugForm } from './slug-form';

/** FR-SLUG-001…007 screen, for the member (/app/profile/slug) and the LT (/lt/members/[id]/slug). */
export async function SlugScreen({
  actor,
  memberId,
  businessName,
  back,
  banner,
}: {
  actor: Actor;
  memberId: number;
  businessName: string;
  back: Route;
  banner?: string;
}) {
  const [s, chapter] = await Promise.all([slugStatus(getDb(), actor, memberId, businessName), getChapter()]);
  const domain = chapter?.domain ?? 'lvbpluto.com';
  return (
    <>
      <AppBar title="Page address" back={back} />
      {banner && <EditingBanner text={banner} />}
      <AppPage
        title="Page address"
        subtitle="The link people use to open your page. Usually your business name."
      >
        <div className="flex max-w-xl flex-col gap-5">
          <Card className="flex flex-col gap-3">
            <p className="text-[13px] font-bold text-muted">Now</p>
            <p className="font-bold break-all text-ink">
              {s.current ? `${domain}/${s.current}` : `${domain}/m/${memberId}`}
              {!s.current && (
                <span className="block text-sm font-medium text-muted">
                  Temporary link until an address is approved.
                </span>
              )}
            </p>
            <p className="text-sm text-muted">
              Always works:{' '}
              <b className="text-ink">
                {domain}/m/{memberId}
              </b>{' '}
              (also in your QR code).
            </p>
            {s.pending && (
              <p className="flex flex-wrap items-center gap-2">
                <StatusPill status="pending">Waiting for LT approval</StatusPill>
                <span className="text-sm font-semibold text-ink">/{s.pending}</span>
              </p>
            )}
          </Card>
          <Card>
            <SlugForm
              memberId={memberId}
              domain={domain}
              current={s.current}
              pending={s.pending}
              cooldownDays={banner ? 0 : s.cooldownDays}
              suggestion={s.suggestion}
            />
            <p className="mt-4 text-[13px] text-muted">
              Old addresses keep working: they forward to the new one. You can change your address once every
              few months.
            </p>
          </Card>
        </div>
      </AppPage>
    </>
  );
}
