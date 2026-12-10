import { eq, getTableColumns, getTableName } from 'drizzle-orm';
import type { MySqlColumn, MySqlTable } from 'drizzle-orm/mysql-core';
import { strToU8, zipSync } from 'fflate';
import type { Db } from '@/db';
import * as t from '@/db/schema';
import type { Actor } from '@/server/auth/actor';
import { requirePermission } from '@/server/rbac/require';
import { audit } from './audit';
import { csvCell } from './audit-log';

/**
 * "Export all data" (FR-SET-011): a ZIP with one CSV per table and the media index (media.csv: every
 * stored file's key, type and owner). Left out: login secrets (sessions, password hashes, 2FA secrets,
 * invite tokens, push keys), raw page-view events (the daily counts are included) and page version
 * snapshots. Sealed settings secrets are blanked. Super Admin only; the export itself is audited.
 */
const TABLES: MySqlTable[] = [
  t.chapters,
  t.settings,
  t.emailTemplates,
  t.users,
  t.members,
  t.membershipRenewals,
  t.categories,
  t.profiles,
  t.profileSections,
  t.services,
  t.socialLinks,
  t.testimonials,
  t.slugHistory,
  t.media,
  t.ltTerms,
  t.chapterTeams,
  t.teamAssignments,
  t.chapterContentBlocks,
  t.enquiries,
  t.approvals,
  t.announcements,
  t.userNotifications,
  t.notificationLog,
  t.pageEventDaily,
  t.auditLogs,
];
const SECRET_SETTINGS = new Set(['smtpPassword', 'sesSecretAccessKey']);

const cell = (v: unknown) =>
  csvCell(
    v === null || v === undefined
      ? ''
      : v instanceof Date
        ? v.toISOString()
        : typeof v === 'object'
          ? JSON.stringify(v)
          : String(v),
  );

export async function exportAllData(db: Db, actor: Actor | null) {
  const me = await requirePermission(db, actor, 'settings.manage');
  const files: Record<string, Uint8Array> = {};
  const counts: Record<string, number> = {};
  for (const table of TABLES) {
    const cols = getTableColumns(table) as Record<string, MySqlColumn>;
    const byChapter = cols.chapterId;
    // ponytail: whole-table reads; fine for one chapter (hundreds of rows). Stream per table if it grows.
    const rows = (await (byChapter
      ? db.select().from(table).where(eq(byChapter, me.chapterId))
      : db.select().from(table))) as Record<string, unknown>[];
    const name = getTableName(table);
    const keys = Object.keys(cols);
    const lines = [keys.map((k) => csvCell(cols[k]?.name ?? k)).join(',')];
    for (const r of rows) {
      if (name === 'settings' && SECRET_SETTINGS.has(String(r.key))) r.value = '';
      lines.push(keys.map((k) => cell(r[k])).join(','));
    }
    files[`${name}.csv`] = strToU8(`﻿${lines.join('\r\n')}\r\n`);
    counts[name] = rows.length;
  }
  files['README.txt'] = strToU8(
    `LVB Pluto data export, ${new Date().toISOString()}.\r\nOne CSV per table (UTF-8, Excel-friendly). media.csv is the index of stored files (images and PDFs); the files themselves stay in storage.\r\nNot included: login secrets, raw page-view events, page version history.\r\n`,
  );
  await audit(db, {
    chapterId: me.chapterId,
    actorUserId: me.userId,
    action: 'data.exported',
    after: { tables: Object.keys(counts).length, rows: Object.values(counts).reduce((a, b) => a + b, 0) },
  });
  return { zip: zipSync(files, { level: 6 }), counts };
}
