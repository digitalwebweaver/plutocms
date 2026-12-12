'use server';

import type { Route } from 'next';
import { revalidatePath, revalidateTag } from 'next/cache';
import { refreshPublic } from '@/server/refresh';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { getDb } from '@/db';
import { getCurrentActor } from '@/server/auth/session';
import { ForbiddenError } from '@/server/rbac/require';
import { AccountError } from '@/server/services/accounts';
import { CategoryError, createCategory, mergeCategories, renameCategory } from '@/server/services/categories';
import {
  createMember,
  MemberError,
  memberInviteLink,
  sendMemberInvite,
  sendMemberPasswordReset,
  setMemberStatus,
  updateMember,
  type MemberStatus,
} from '@/server/services/members';
import { MembershipError, renewMembership } from '@/server/services/membership';
import { MediaError } from '@/server/services/media';
import { setHeroImage } from '@/server/services/profiles';
import { anonymiseMember, MemberDataError, requestDeletion } from '@/server/services/member-data';
import { ImportError, previewImport, startImport, type RawRow } from '@/server/services/member-import';

export type ActionState = {
  ok?: boolean;
  message?: string;
  error?: string;
  fieldErrors?: Record<string, string>;
};

/** Service errors → form state. Unknown errors are rethrown (500, Sentry later). */
function toState(e: unknown): ActionState {
  if (e instanceof ForbiddenError) return { error: 'You don’t have permission to do this.' };
  if (e instanceof MemberError || e instanceof CategoryError || e instanceof MembershipError) {
    return e.field ? { fieldErrors: { [e.field]: e.message } } : { error: e.message };
  }
  if (e instanceof AccountError) return { error: e.message };
  if (e instanceof z.ZodError) {
    return {
      fieldErrors: Object.fromEntries(e.issues.map((i) => [String(i.path[0] ?? 'form'), i.message])),
    };
  }
  throw e;
}

const form = (fd: FormData) => Object.fromEntries([...fd.entries()].filter(([, v]) => typeof v === 'string'));
const refresh = (memberId?: number) => {
  // Public member pages are cached (3G): name, business, status and categories show there; home, directory,
  // category pages, sitemap and llms.txt list members; IndexNow hears about it (6C).
  void refreshPublic(
    memberId ? { tags: ['directory'], memberIds: [memberId] } : { tags: ['member-pages', 'directory'] },
  );
  revalidatePath('/lt/members');
  if (memberId) revalidatePath(`/lt/members/${memberId}`);
};

export async function createMemberAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  let memberId: number;
  try {
    ({ memberId } = await createMember(getDb(), await getCurrentActor(), form(fd), {
      invite: fd.get('invite') === 'on',
    }));
  } catch (e) {
    return toState(e);
  }
  refresh();
  redirect(`/lt/members/${memberId}?created=1` as Route);
}

export async function updateMemberAction(
  memberId: number,
  _prev: ActionState,
  fd: FormData,
): Promise<ActionState> {
  try {
    await updateMember(getDb(), await getCurrentActor(), memberId, form(fd));
  } catch (e) {
    return toState(e);
  }
  refresh(memberId);
  return { ok: true, message: 'Details saved.' };
}

const statusSchema = z.enum(['active', 'on_hold', 'suspended', 'deactivated']);

export async function setMemberStatusAction(
  memberId: number,
  status: MemberStatus,
  reason?: string,
): Promise<ActionState> {
  try {
    await setMemberStatus(
      getDb(),
      await getCurrentActor(),
      memberId,
      statusSchema.parse(status),
      reason?.slice(0, 300),
    );
  } catch (e) {
    return toState(e);
  }
  refresh(memberId);
  const done = {
    active: 'Member reactivated.',
    on_hold: 'Member put on hold.',
    suspended: 'Member suspended and logged out.',
    deactivated: 'Member deactivated and logged out.',
  };
  return { ok: true, message: done[status] };
}

export async function sendInviteAction(memberId: number): Promise<ActionState> {
  try {
    await sendMemberInvite(getDb(), await getCurrentActor(), memberId);
  } catch (e) {
    return toState(e);
  }
  refresh(memberId);
  return { ok: true, message: 'Invite sent.' };
}

export type InviteLink = { url: string; expiresAt: string; name: string; mobile: string | null };

/** A fresh invite link to share by WhatsApp or copy (no email). Replaces any earlier link. */
export async function inviteLinkAction(memberId: number): Promise<ActionState & { link?: InviteLink }> {
  try {
    const r = await memberInviteLink(getDb(), await getCurrentActor(), memberId);
    return { ok: true, link: { ...r, expiresAt: r.expiresAt.toISOString() } };
  } catch (e) {
    return toState(e);
  }
}

export async function sendResetAction(memberId: number): Promise<ActionState> {
  try {
    await sendMemberPasswordReset(getDb(), await getCurrentActor(), memberId);
  } catch (e) {
    return toState(e);
  }
  refresh(memberId);
  return { ok: true, message: 'Password reset link sent.' };
}

export async function createCategoryAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    await createCategory(getDb(), await getCurrentActor(), form(fd));
  } catch (e) {
    return toState(e);
  }
  revalidatePath('/lt/categories');
  revalidateTag('member-pages'); // category names and slugs show on public pages
  revalidateTag('directory');
  return { ok: true, message: 'Category added.' };
}

export async function renameCategoryAction(
  id: number,
  _prev: ActionState,
  fd: FormData,
): Promise<ActionState> {
  try {
    await renameCategory(getDb(), await getCurrentActor(), id, form(fd));
  } catch (e) {
    return toState(e);
  }
  revalidatePath('/lt/categories');
  revalidateTag('member-pages'); // category names and slugs show on public pages
  revalidateTag('directory');
  return { ok: true, message: 'Category updated.' };
}

export async function mergeCategoryAction(
  fromId: number,
  _prev: ActionState,
  fd: FormData,
): Promise<ActionState> {
  try {
    const { moved } = await mergeCategories(getDb(), await getCurrentActor(), fromId, Number(fd.get('into')));
    revalidatePath('/lt/categories');
    revalidateTag('member-pages'); // category names and slugs show on public pages
    revalidateTag('directory');
    revalidatePath('/lt/members');
    return { ok: true, message: `Merged. ${moved} member${moved === 1 ? '' : 's'} moved.` };
  } catch (e) {
    return toState(e);
  }
}

export type ImportPreviewState = {
  error?: string;
  fileName?: string;
  /** Rows with problems, for the report. */
  problems?: { line: number; name: string; email: string; errors: string[] }[];
  /** Rows that will import. */
  ready?: RawRow[];
  /** Every row, sent back on confirm: the job checks them all again, so its report lists the skipped ones too. */
  all?: RawRow[];
};

/** Bulk import step 1 (FR-MEM-003): parse and check the file, save nothing. */
export async function previewImportAction(
  _prev: ImportPreviewState,
  fd: FormData,
): Promise<ImportPreviewState> {
  const file = fd.get('file');
  if (!(file instanceof File) || !file.size) return { error: 'Choose a .csv or .xlsx file.' };
  try {
    const rows = await previewImport(
      getDb(),
      await getCurrentActor(),
      file.name,
      new Uint8Array(await file.arrayBuffer()),
    );
    return {
      fileName: file.name,
      problems: rows
        .filter((r) => r.errors.length)
        .map((r) => ({ line: r.raw.line, name: r.raw.name, email: r.raw.email, errors: r.errors })),
      ready: rows.filter((r) => !r.errors.length).map((r) => r.raw),
      all: rows.map((r) => r.raw),
    };
  } catch (e) {
    if (e instanceof ImportError) return { error: e.message };
    return { error: toState(e).error ?? 'Something went wrong.' };
  }
}

/** Bulk import step 2: queue the job and go to its progress page. */
export async function startImportAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  let jobId: string;
  try {
    const rows: unknown = JSON.parse(String(fd.get('rows') ?? '[]'));
    jobId = await startImport(getDb(), await getCurrentActor(), rows, fd.get('invite') === 'on');
  } catch (e) {
    if (e instanceof SyntaxError || e instanceof z.ZodError)
      return { error: 'The checked rows were lost. Upload the file again.' };
    return toState(e);
  }
  redirect(`/lt/members/import?job=${jobId}` as Route);
}

/** FR-MSHIP-007: set a new expiry date (renewal history keeps the previous one). */
export async function renewMembershipAction(
  memberId: number,
  _prev: ActionState,
  fd: FormData,
): Promise<ActionState> {
  try {
    await renewMembership(getDb(), await getCurrentActor(), memberId, form(fd));
  } catch (e) {
    return toState(e);
  }
  refresh(memberId);
  revalidatePath('/lt/membership');
  return { ok: true, message: 'Membership renewed.' };
}

/** Attach an uploaded hero image (avatar / logo / cover) to a draft page (3B; editors in 3C). */
export async function setHeroImageAction(
  memberId: number,
  slot: 'avatar' | 'logo' | 'cover',
  mediaId: number | null,
): Promise<ActionState> {
  try {
    await setHeroImage(
      getDb(),
      await getCurrentActor(),
      Number(memberId),
      slot,
      mediaId === null ? null : Number(mediaId),
    );
  } catch (e) {
    if (e instanceof MediaError) return { error: e.message };
    return toState(e);
  }
  revalidatePath('/app', 'layout');
  return { ok: true, message: mediaId ? 'Photo updated.' : 'Photo removed.' };
}

/** NFR-COMP-002: a member asks for their data to be deleted (Super Admins are told). */
export async function requestDeletionAction(): Promise<ActionState> {
  try {
    await requestDeletion(getDb(), await getCurrentActor());
  } catch (e) {
    return toState(e);
  }
  return {
    ok: true,
    message: 'Request sent. The chapter admin will contact you before anything is deleted.',
  };
}

/** Super Admin: anonymise a member (not reversible). The name is typed to confirm. */
export async function anonymiseMemberAction(memberId: number, confirmName: string): Promise<ActionState> {
  try {
    await anonymiseMember(
      getDb(),
      await getCurrentActor(),
      Number(memberId),
      String(confirmName).slice(0, 200),
    );
  } catch (e) {
    if (e instanceof MemberDataError) return { error: e.message };
    return toState(e);
  }
  refresh(memberId);
  return { ok: true, message: 'Member data deleted.' };
}
