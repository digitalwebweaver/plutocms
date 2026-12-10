'use server';

import { revalidatePath } from 'next/cache';
import { refreshPublic } from '@/server/refresh';
import { z } from 'zod';
import { getDb } from '@/db';
import { getCurrentActor } from '@/server/auth/session';
import { ForbiddenError } from '@/server/rbac/require';
import {
  previewTemplate,
  restoreGroup,
  restoreTemplate,
  saveGroup,
  saveTemplate,
  sendDeliveryTest,
  sendTestTemplate,
  SettingsError,
} from '@/server/services/settings-admin';
import { setSetting } from '@/server/settings';
import { groupDef } from '@/server/settings/groups';
import type { ActionState } from './members';

function toState(e: unknown): ActionState {
  if (e instanceof ForbiddenError) return { error: 'Only the Super Admin can change settings.' };
  if (e instanceof SettingsError) return { error: e.message };
  if (e instanceof z.ZodError)
    return {
      error: 'Please check the highlighted fields.',
      fieldErrors: Object.fromEntries(e.issues.map((i) => [String(i.path[0] ?? ''), i.message])),
    };
  throw e;
}

/** FR-SET-014: settings that public pages show refresh those pages at once. */
async function refresh(groupId: string) {
  if (groupDef(groupId)?.publicPages) {
    const chapterId = (await getCurrentActor())?.chapterId;
    await refreshPublic({
      tags: ['member-pages', 'chapter-home', 'directory'],
      allMembersOfChapter: chapterId,
    });
    revalidatePath('/', 'layout');
  }
  revalidatePath('/admin', 'layout');
}

/** The /admin dashboard switch (1D): require 2FA for LT and Super Admin. */
export async function setTwoFactorRequiredAction(
  required: boolean,
): Promise<{ ok: boolean; error?: string }> {
  try {
    await setSetting(
      getDb(),
      await getCurrentActor(),
      'access',
      'ltTwoFactorRequired',
      z.boolean().parse(required),
    );
  } catch (e) {
    if (e instanceof ForbiddenError) return { ok: false, error: 'Only the Super Admin can change this.' };
    throw e;
  }
  revalidatePath('/admin');
  return { ok: true };
}

export async function saveSettingsAction(
  groupId: string,
  values: Record<string, unknown>,
): Promise<ActionState> {
  try {
    const changed = await saveGroup(getDb(), await getCurrentActor(), groupId, values);
    await refresh(groupId);
    return { ok: true, message: changed.length ? 'Saved' : 'No changes' };
  } catch (e) {
    return toState(e);
  }
}

export async function restoreSettingsAction(groupId: string): Promise<ActionState> {
  try {
    await restoreGroup(getDb(), await getCurrentActor(), groupId);
    await refresh(groupId);
    return { ok: true, message: 'Defaults restored' };
  } catch (e) {
    return toState(e);
  }
}

/** Uses the saved delivery settings (save first). */
export async function sendDeliveryTestAction(): Promise<ActionState> {
  try {
    const to = await sendDeliveryTest(getDb(), await getCurrentActor());
    return { ok: true, message: `Test email sent to ${to}` };
  } catch (e) {
    if (e instanceof ForbiddenError) return toState(e);
    // Show what the email service said (wrong password, unverified sender…), not a generic failure.
    return { error: `Couldn’t send: ${(e as Error).message}`.slice(0, 300) };
  }
}

export async function saveTemplateAction(key: string, values: unknown): Promise<ActionState> {
  try {
    await saveTemplate(getDb(), await getCurrentActor(), key, values);
    revalidatePath('/admin/settings/emails', 'layout');
    return { ok: true, message: 'Saved' };
  } catch (e) {
    return toState(e);
  }
}

export async function restoreTemplateAction(key: string): Promise<ActionState> {
  try {
    await restoreTemplate(getDb(), await getCurrentActor(), key);
    revalidatePath('/admin/settings/emails', 'layout');
    return { ok: true, message: 'Default copy restored' };
  } catch (e) {
    return toState(e);
  }
}

export async function previewTemplateAction(
  key: string,
  values: unknown,
): Promise<{ subject: string; html: string } | ActionState> {
  try {
    const { subject, html } = await previewTemplate(getDb(), await getCurrentActor(), key, values);
    return { subject, html };
  } catch (e) {
    return toState(e);
  }
}

export async function sendTestTemplateAction(key: string, values: unknown): Promise<ActionState> {
  try {
    const to = await sendTestTemplate(getDb(), await getCurrentActor(), key, values);
    return { ok: true, message: `Test sent to ${to}` };
  } catch (e) {
    if (e instanceof ForbiddenError || e instanceof z.ZodError) return toState(e);
    return { error: `Couldn’t send: ${(e as Error).message}`.slice(0, 300) };
  }
}
