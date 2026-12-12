'use client';

import { useState, useTransition } from 'react';
import { Button, buttonClass } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Dialog } from '@/components/ui/overlay';
import { toast } from '@/components/ui/toast';
import { formatDate } from '@/lib/format';
import { inviteLinkAction, type InviteLink } from '@/server/actions/members';

/** wa.me needs the country code: a 10-digit Indian mobile gets 91. */
const waNumber = (mobile: string | null) => {
  const d = (mobile ?? '').replace(/\D/g, '');
  return d.length === 10 ? `91${d}` : d;
};

/** "Get invite link": a fresh link to send on WhatsApp or copy, for chapters without email set up. */
export function InviteLinkButton({
  memberId,
  size = 'sm',
  variant = 'secondary',
  label = 'Get invite link',
}: {
  memberId: number;
  size?: 'sm' | 'md';
  variant?: 'primary' | 'secondary';
  label?: string;
}) {
  const [pending, start] = useTransition();
  const [link, setLink] = useState<InviteLink | null>(null);

  const open = () =>
    start(async () => {
      const res = await inviteLinkAction(memberId);
      if (res.link) setLink(res.link);
      else toast(res.error ?? 'Couldn’t create the link', 'error');
    });

  const message = link
    ? `Hi ${link.name.split(' ')[0]}, your LVB Pluto member page is ready. Set your password and edit your page here: ${link.url}`
    : '';
  const copy = async () => {
    if (!link) return;
    await navigator.clipboard.writeText(link.url);
    toast('Link copied', 'success');
  };

  return (
    <>
      <Button size={size} variant={variant} loading={pending} onClick={open}>
        <Icon name="link" /> {label}
      </Button>
      <Dialog
        open={!!link}
        onClose={() => setLink(null)}
        title={link ? `Invite link for ${link.name}` : ''}
        description={
          link
            ? `Works once, until ${formatDate(link.expiresAt.slice(0, 10))}. Any earlier link for this member no longer works.`
            : undefined
        }
        footer={
          link && (
            <>
              <Button variant="secondary" size="sm" onClick={copy}>
                <Icon name="copy" /> Copy link
              </Button>
              <a
                className={buttonClass('primary', 'sm')}
                href={`https://wa.me/${waNumber(link.mobile)}?text=${encodeURIComponent(message)}`}
                target="_blank"
                rel="noopener"
              >
                <Icon name="whatsapp" /> Send on WhatsApp
              </a>
            </>
          )
        }
      >
        {link && (
          <input
            readOnly
            aria-label="Invite link"
            value={link.url}
            onFocus={(e) => e.currentTarget.select()}
            className="w-full rounded-input border border-line-strong bg-tint px-3 py-2.5 text-sm text-ink"
          />
        )}
      </Dialog>
    </>
  );
}
