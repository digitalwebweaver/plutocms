import type { Metadata } from 'next';
import { forbidden, notFound } from 'next/navigation';
import { AppBar, AppPage } from '@/components/app/app-shell';
import { Card } from '@/components/ui/card';
import { Icon } from '@/components/ui/icon';
import { getDb } from '@/db';
import { formatDateTime, formatPhone } from '@/lib/format';
import { requireArea } from '@/server/auth/session';
import { ForbiddenError } from '@/server/rbac/require';
import { EnquiryError, getEnquiry } from '@/server/services/enquiries';
import { StatusPicker } from './status-picker';

export const metadata: Metadata = { title: 'Enquiry', robots: { index: false } };

type Props = { params: Promise<{ id: string }> };

/** One enquiry: who, what, and big Call / WhatsApp / Email buttons (plan/11 §4). */
export default async function EnquiryPage({ params }: Props) {
  const actor = await requireArea('app');
  const e = await getEnquiry(getDb(), actor, Number((await params).id) || 0).catch((err: unknown) => {
    if (err instanceof ForbiddenError) forbidden();
    if (err instanceof EnquiryError) notFound();
    throw err;
  });
  const first = e.name.split(' ')[0];
  const wa = `https://wa.me/${e.phone.replace(/\D/g, '')}?text=${encodeURIComponent(`Hi ${first}, thanks for your enquiry${e.service ? ` about ${e.service}` : ''}.`)}`;
  const btn =
    'flex min-h-14 flex-1 flex-col items-center justify-center gap-1 rounded-card text-sm font-bold';

  return (
    <>
      <AppBar title="Enquiry" back="/app/enquiries" />
      <AppPage>
        <div className="flex max-w-2xl flex-col gap-4">
          <Card className="flex flex-col gap-4">
            <div>
              <h1 className="text-2xl font-extrabold text-ink">{e.name}</h1>
              <p className="text-sm text-muted">
                {formatDateTime(e.createdAt)}
                {e.service ? ` · ${e.service}` : ''}
              </p>
            </div>
            <div className="flex gap-2">
              <a href={`tel:${e.phone}`} className={`${btn} bg-brand text-white`}>
                <Icon name="phone" className="text-xl" /> Call
              </a>
              <a href={wa} target="_blank" rel="noopener" className={`${btn} bg-[#1A7F45] text-white`}>
                <Icon name="whatsapp" className="text-xl" /> WhatsApp
              </a>
              {e.email && (
                <a
                  href={`mailto:${e.email}?subject=${encodeURIComponent(`Re: your enquiry${e.service ? ` about ${e.service}` : ''}`)}`}
                  className={`${btn} border border-line-strong text-brand`}
                >
                  <Icon name="mail" className="text-xl" /> Email
                </a>
              )}
            </div>
            <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
              <div>
                <dt className="font-bold text-muted">Phone</dt>
                <dd className="font-semibold text-ink">{formatPhone(e.phone)}</dd>
              </div>
              {e.email && (
                <div>
                  <dt className="font-bold text-muted">Email</dt>
                  <dd className="font-semibold break-all text-ink">{e.email}</dd>
                </div>
              )}
            </dl>
          </Card>
          <Card>
            <h2 className="mb-2 font-bold text-ink">Message</h2>
            <p className="leading-relaxed whitespace-pre-line text-ink">{e.message}</p>
          </Card>
          <Card className="flex flex-col gap-3">
            <h2 className="font-bold text-ink">Status</h2>
            <StatusPicker id={e.id} status={e.status as 'new' | 'contacted' | 'converted'} />
          </Card>
        </div>
      </AppPage>
    </>
  );
}
