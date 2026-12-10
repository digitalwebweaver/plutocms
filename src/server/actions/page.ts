'use server';

import { revalidatePath } from 'next/cache';
import { refreshPublic } from '@/server/refresh';
import { z } from 'zod';
import { getDb } from '@/db';
import { getCurrentActor } from '@/server/auth/session';
import { ForbiddenError } from '@/server/rbac/require';
import { MediaError } from '@/server/services/media';
import {
  deleteService,
  EditorError,
  moveService,
  saveSection,
  saveService,
  SECTION_SCHEMAS,
} from '@/server/services/page-editor';
import {
  deleteTestimonial,
  reorderSections,
  saveFaq,
  saveOptional,
  saveSocial,
  saveTestimonial,
  setSectionVisible,
  type OptionalType,
} from '@/server/services/page-sections';
import { publish, PublishError, restoreVersion } from '@/server/services/publishing';

export type SaveState = {
  ok?: boolean;
  savedAt?: string;
  error?: string;
  fieldErrors?: Record<string, string>;
};

/** Errors → editor state. Field paths are joined ("phones.0.number") so forms can point at the field. */
function toState(e: unknown): SaveState {
  if (e instanceof ForbiddenError) return { error: 'You don’t have permission to edit this page.' };
  if (e instanceof EditorError)
    return e.field ? { fieldErrors: { [e.field]: e.message } } : { error: e.message };
  if (e instanceof MediaError || e instanceof PublishError) return { error: e.message };
  if (e instanceof z.ZodError)
    return {
      error: 'Some fields need attention.',
      fieldErrors: Object.fromEntries(e.issues.map((i) => [i.path.join('.') || 'form', i.message])),
    };
  throw e;
}

const ok = (): SaveState => ({ ok: true, savedAt: new Date().toISOString() });

/** Auto-save one section of the draft page (FR-APP-006). */
export async function saveSectionAction(
  memberId: number,
  type: keyof typeof SECTION_SCHEMAS,
  data: unknown,
): Promise<SaveState> {
  try {
    await saveSection(getDb(), await getCurrentActor(), Number(memberId), type, data);
    return ok();
  } catch (e) {
    return toState(e);
  }
}

export async function saveServiceAction(
  memberId: number,
  serviceId: number | null,
  data: unknown,
): Promise<SaveState> {
  try {
    await saveService(
      getDb(),
      await getCurrentActor(),
      Number(memberId),
      serviceId ? Number(serviceId) : null,
      data,
    );
    return ok();
  } catch (e) {
    return toState(e);
  }
}

export async function deleteServiceAction(memberId: number, serviceId: number): Promise<SaveState> {
  try {
    await deleteService(getDb(), await getCurrentActor(), Number(memberId), Number(serviceId));
    return ok();
  } catch (e) {
    return toState(e);
  }
}

export async function moveServiceAction(
  memberId: number,
  serviceId: number,
  dir: 'up' | 'down',
): Promise<SaveState> {
  try {
    await moveService(
      getDb(),
      await getCurrentActor(),
      Number(memberId),
      Number(serviceId),
      dir === 'up' ? 'up' : 'down',
    );
    return ok();
  } catch (e) {
    return toState(e);
  }
}

const run = async (fn: () => Promise<unknown>): Promise<SaveState> => {
  try {
    await fn();
    return ok();
  } catch (e) {
    return toState(e);
  }
};

export async function saveOptionalAction(memberId: number, type: OptionalType, data: unknown) {
  return run(async () => saveOptional(getDb(), await getCurrentActor(), Number(memberId), type, data));
}
export async function saveFaqAction(memberId: number, items: unknown) {
  return run(async () => saveFaq(getDb(), await getCurrentActor(), Number(memberId), items));
}
export async function saveSocialAction(memberId: number, links: unknown) {
  return run(async () => saveSocial(getDb(), await getCurrentActor(), Number(memberId), links));
}
export async function saveTestimonialAction(memberId: number, id: number | null, data: unknown) {
  return run(async () =>
    saveTestimonial(getDb(), await getCurrentActor(), Number(memberId), id ? Number(id) : null, data),
  );
}
export async function deleteTestimonialAction(memberId: number, id: number) {
  return run(async () => deleteTestimonial(getDb(), await getCurrentActor(), Number(memberId), Number(id)));
}
export async function reorderSectionsAction(memberId: number, order: unknown) {
  return run(async () => reorderSections(getDb(), await getCurrentActor(), Number(memberId), order));
}
export async function setSectionVisibleAction(memberId: number, type: string, visible: boolean) {
  return run(async () =>
    setSectionVisible(getDb(), await getCurrentActor(), Number(memberId), String(type), !!visible),
  );
}

export type PublishResult =
  | { status: 'published' | 'pending' }
  | { status: 'invalid'; problems: { section: string; message: string }[] }
  | { status: 'error'; error: string };

/** FR-APP-006/007: publish the draft (or send the first publish for approval). */
export async function publishAction(memberId: number): Promise<PublishResult> {
  try {
    const res = await publish(getDb(), await getCurrentActor(), Number(memberId));
    if (res.status === 'published') {
      // Public page cache (3G) is tagged per member; sitemap, lists and IndexNow follow (6C).
      await refreshPublic({ tags: ['directory'], memberIds: [Number(memberId)] });
    }
    revalidatePath('/app', 'layout');
    revalidatePath('/lt/members/[id]/page', 'layout');
    return res;
  } catch (e) {
    const s = toState(e);
    return { status: 'error', error: s.error ?? 'Couldn’t publish.' };
  }
}

/** FR-APP-008: a published version becomes the draft again. */
export async function restoreVersionAction(memberId: number, versionId: number): Promise<SaveState> {
  return run(async () => {
    await restoreVersion(getDb(), await getCurrentActor(), Number(memberId), Number(versionId));
    revalidatePath('/app', 'layout');
  });
}
