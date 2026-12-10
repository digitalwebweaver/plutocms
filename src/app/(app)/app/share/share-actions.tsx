'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';

/** Copy / native share / share targets (FR-APP-013). */
export function ShareActions({ link, text }: { link: string; text: string }) {
  const [copied, setCopied] = useState(false);
  const enc = encodeURIComponent;
  const targets = [
    {
      label: 'WhatsApp',
      icon: 'whatsapp' as const,
      href: `https://wa.me/?text=${enc(`${text} ${link}`)}`,
      cls: 'bg-[#1A7F45] text-white',
    },
    {
      label: 'LinkedIn',
      icon: 'linkedin' as const,
      href: `https://www.linkedin.com/sharing/share-offsite/?url=${enc(link)}`,
      cls: 'bg-[#0A66C2] text-white',
    },
    {
      label: 'Facebook',
      icon: 'facebook' as const,
      href: `https://www.facebook.com/sharer/sharer.php?u=${enc(link)}`,
      cls: 'bg-[#0F6BDB] text-white',
    },
  ];
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-2 rounded-input border border-line-strong bg-tint p-1.5 pl-4">
        <span className="min-w-0 flex-1 truncate font-semibold text-ink">
          {link.replace(/^https?:\/\//, '')}
        </span>
        <Button
          size="sm"
          variant={copied ? 'secondary' : 'primary'}
          onClick={async () => {
            await navigator.clipboard.writeText(link);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
          }}
        >
          <Icon name={copied ? 'check' : 'link'} /> {copied ? 'Copied' : 'Copy'}
        </Button>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4">
        {targets.map((t) => (
          <a
            key={t.label}
            href={t.href}
            target="_blank"
            rel="noopener"
            className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-full font-bold ${t.cls}`}
          >
            <Icon name={t.icon} /> {t.label}
          </a>
        ))}
        <button
          type="button"
          onClick={() => navigator.share?.({ title: text, url: link }).catch(() => {})}
          className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-line-strong font-bold text-brand"
        >
          <Icon name="share" /> More
        </button>
      </div>
    </div>
  );
}
