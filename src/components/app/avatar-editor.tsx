'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { toast } from '@/components/ui/toast';
import { setHeroImageAction } from '@/server/actions/members';
import { ImageUploader } from './image-uploader';

/** Profile photo: shows the draft avatar and opens the uploader (3B; the full hero editor is 3C). */
export function AvatarEditor({
  memberId,
  name,
  avatar,
}: {
  memberId: number;
  name: string;
  avatar?: { url: string; srcSet: string; alt: string };
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const save = (mediaId: number | null) =>
    new Promise<void>((resolve) =>
      start(async () => {
        const res = await setHeroImageAction(memberId, 'avatar', mediaId);
        toast(res.message ?? res.error ?? 'Done', res.ok ? 'success' : 'error');
        router.refresh();
        resolve();
      }),
    );

  return (
    <div className="flex items-center gap-4">
      {avatar ? (
        // eslint-disable-next-line @next/next/no-img-element -- pre-sized WebP variants from /media
        <img
          src={avatar.url}
          srcSet={avatar.srcSet}
          sizes="64px"
          alt={avatar.alt}
          width={64}
          height={64}
          className="size-16 flex-none rounded-full object-cover"
        />
      ) : (
        <span className="inline-flex size-16 flex-none items-center justify-center rounded-full bg-grad text-2xl font-bold text-white">
          {name.replace(/^Dr\.\s*/, '').charAt(0)}
        </span>
      )}
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="secondary" onClick={() => setOpen(true)} loading={pending}>
          <Icon name="camera" /> {avatar ? 'Change photo' : 'Add photo'}
        </Button>
        {avatar && (
          <Button size="sm" variant="ghost" onClick={() => save(null)} disabled={pending}>
            Remove
          </Button>
        )}
      </div>
      <ImageUploader
        kind="avatar"
        memberId={memberId}
        label="Profile photo"
        open={open}
        onClose={() => setOpen(false)}
        onUploaded={(img) => save(img.id)}
      />
    </div>
  );
}
