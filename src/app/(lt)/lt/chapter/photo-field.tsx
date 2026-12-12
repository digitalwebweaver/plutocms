'use client';

import { useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Input } from '@/components/ui/field';
import { toast } from '@/components/ui/toast';
import { MAX_IMAGE_BYTES } from '@/lib/media-kinds';

/**
 * Chapter page photo: upload one (checked, re-encoded and resized by POST /api/media, public at once) or
 * paste an https link. The field holds the uploaded photo's largest size, e.g. /media/m/<uuid>/1920.webp.
 */
export function PhotoField({
  id,
  value,
  invalid,
  onChange,
}: {
  id: string;
  value: string;
  invalid?: boolean;
  onChange: (v: string) => void;
}) {
  const file = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  async function upload(f: File) {
    if (f.size > MAX_IMAGE_BYTES) return toast('Photos can be up to 10 MB.', 'error');
    setBusy(true);
    try {
      const body = new FormData();
      body.set('file', f);
      body.set('meta', JSON.stringify({ kind: 'gallery', chapter: true, decorative: true }));
      const res = await fetch('/api/media', { method: 'POST', body });
      const out = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
      if (!res.ok || !out.url) throw new Error(out.error ?? 'The upload didn’t work. Try again.');
      onChange(out.url);
      toast('Photo uploaded. Save to show it on the site.', 'success');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'The upload didn’t work.', 'error');
    } finally {
      setBusy(false);
      if (file.current) file.current.value = '';
    }
  }

  return (
    <div className="flex items-start gap-3">
      <span className="inline-flex size-16 flex-none items-center justify-center overflow-hidden rounded-chip border border-line bg-tint text-2xl text-subtle">
        {value ? (
          // eslint-disable-next-line @next/next/no-img-element -- small preview of an uploaded or linked photo
          <img src={value} alt="" className="size-full object-cover" />
        ) : (
          <Icon name="image" />
        )}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            variant="secondary"
            loading={busy}
            onClick={() => file.current?.click()}
          >
            <Icon name="camera" /> {value ? 'Replace photo' : 'Upload photo'}
          </Button>
          {value && (
            <Button type="button" size="sm" variant="ghost" onClick={() => onChange('')}>
              Remove
            </Button>
          )}
        </div>
        <Input
          id={id}
          value={value}
          invalid={invalid}
          inputMode="url"
          placeholder="or paste a link: https://…"
          onChange={(e) => onChange(e.target.value)}
        />
        <input
          ref={file}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/heic,image/heif"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void upload(f);
          }}
        />
      </div>
    </div>
  );
}
