import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { AppBar, AppPage } from '@/components/app/app-shell';
import { buttonClass } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/feedback';
import { getDb } from '@/db';
import { requireArea } from '@/server/auth/session';
import { pageLink, publishedPage, shortLink } from '@/server/services/share';
import { ShareActions } from './share-actions';

export const metadata: Metadata = { title: 'Share my page', robots: { index: false } };

/** FR-APP-013: link, QR (FR-SITE-006) and share images for the member's published page. */
export default async function SharePage() {
  const actor = await requireArea('app');
  if (!actor.memberId) notFound();
  const d = await publishedPage(getDb(), actor.memberId, actor.chapterId);
  const id = actor.memberId;
  return (
    <>
      <AppBar title="Share" back="/app/profile" />
      <AppPage
        title="Share my page"
        subtitle="Send your page to clients and partners, or print the QR code on your card."
      >
        {!d ? (
          <Card className="max-w-xl">
            <EmptyState
              icon="share"
              title="Publish your page first"
              description="Sharing opens once your page is live."
            />
          </Card>
        ) : (
          <div className="grid max-w-4xl grid-cols-1 gap-5 lg:grid-cols-[320px_1fr] lg:items-start">
            <Card className="flex flex-col items-center gap-4 text-center">
              {/* eslint-disable-next-line @next/next/no-img-element -- generated SVG QR */}
              <img
                src={`/api/qr/${id}`}
                alt={`QR code for ${shortLink(id)}`}
                width={240}
                height={240}
                className="rounded-card"
              />
              <p className="text-sm text-muted">
                Points to {shortLink(id).replace(/^https?:\/\//, '')}, which always opens your current page.
              </p>
              <div className="flex gap-2">
                <a href={`/api/qr/${id}?format=png&download`} className={buttonClass('secondary', 'sm')}>
                  PNG
                </a>
                <a href={`/api/qr/${id}?download`} className={buttonClass('secondary', 'sm')}>
                  SVG
                </a>
              </div>
            </Card>
            <div className="flex min-w-0 flex-col gap-5">
              <Card>
                <h2 className="mb-3 text-lg font-extrabold text-ink">Your link</h2>
                <ShareActions link={pageLink(d)} text={`${d.name}, ${d.businessName}`} />
              </Card>
              <Card className="flex flex-col gap-4">
                <h2 className="text-lg font-extrabold text-ink">Share images</h2>
                <div className="grid grid-cols-2 gap-3">
                  {[
                    { size: 'square', label: 'Post (1080×1080)', cls: 'aspect-square' },
                    { size: 'story', label: 'Status / story (1080×1920)', cls: 'aspect-[9/16]' },
                  ].map((s) => (
                    <figure key={s.size} className="flex flex-col gap-2">
                      {/* eslint-disable-next-line @next/next/no-img-element -- generated PNG preview */}
                      <img
                        src={`/api/share-image/${id}?size=${s.size}`}
                        alt={`Share image, ${s.label}`}
                        loading="lazy"
                        className={`w-full rounded-card border border-line object-cover ${s.cls}`}
                      />
                      <figcaption className="flex items-center justify-between gap-2 text-[13px] font-semibold text-muted">
                        {s.label}
                        <a
                          href={`/api/share-image/${id}?size=${s.size}&download`}
                          className="font-bold text-brand hover:underline"
                        >
                          Download
                        </a>
                      </figcaption>
                    </figure>
                  ))}
                </div>
              </Card>
            </div>
          </div>
        )}
      </AppPage>
    </>
  );
}
