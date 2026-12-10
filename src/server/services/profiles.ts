import { and, eq } from 'drizzle-orm';
import type { Db } from '@/db';
import { media, profiles } from '@/db/schema';
import type { Actor } from '@/server/auth/actor';
import { requirePermission } from '@/server/rbac/require';
import { audit } from './audit';
import { ltEdited } from './events';
import { MediaError, mediaUrls } from './media';

/** Member page content (requirements/03, 04). Edits go to the draft row; 3E publishes it. */

export const HERO_SLOTS = { avatar: 'avatarMediaId', logo: 'logoMediaId', cover: 'coverMediaId' } as const;
export type HeroSlot = keyof typeof HERO_SLOTS;

/** Put an uploaded image (or none) into the draft hero. The image must be this member's, of the right kind. */
export async function setHeroImage(
  db: Db,
  actor: Actor | null,
  memberId: number,
  slot: HeroSlot,
  mediaId: number | null,
) {
  const me = await requirePermission(db, actor, 'profile.edit.own', { memberId });
  if (!Object.hasOwn(HERO_SLOTS, slot)) throw new MediaError('Unknown image slot.');
  if (mediaId !== null && !Number.isInteger(mediaId)) throw new MediaError('That image can’t be used here.');
  if (mediaId !== null) {
    const [m] = await db
      .select({ kind: media.kind, owner: media.ownerMemberId, chapterId: media.chapterId })
      .from(media)
      .where(eq(media.id, mediaId));
    if (!m || m.owner !== memberId || m.chapterId !== me.chapterId || m.kind !== slot)
      throw new MediaError('That image can’t be used here.');
  }
  await db
    .update(profiles)
    .set({ [HERO_SLOTS[slot]]: mediaId })
    .where(and(eq(profiles.memberId, memberId), eq(profiles.state, 'draft')));
  await audit(db, {
    chapterId: me.chapterId,
    actorUserId: me.userId,
    action: 'profile.image_changed',
    targetType: 'member',
    targetId: memberId,
    after: { slot, mediaId },
  });
  await ltEdited(db, me, memberId);
}

/** Draft hero images with their URLs (own page, LT edit screens). */
export async function draftHeroImages(db: Db, memberId: number) {
  const [p] = await db
    .select({ avatar: profiles.avatarMediaId, logo: profiles.logoMediaId, cover: profiles.coverMediaId })
    .from(profiles)
    .where(and(eq(profiles.memberId, memberId), eq(profiles.state, 'draft')));
  const out: Partial<Record<HeroSlot, { id: number; alt: string; url: string; srcSet: string }>> = {};
  for (const slot of Object.keys(HERO_SLOTS) as HeroSlot[]) {
    const id = p?.[slot];
    if (!id) continue;
    const [m] = await db
      .select({ r2Key: media.r2Key, kind: media.kind, width: media.width, alt: media.altText })
      .from(media)
      .where(eq(media.id, id));
    if (m) out[slot] = { id, alt: m.alt ?? '', ...mediaUrls(m) };
  }
  return out;
}
