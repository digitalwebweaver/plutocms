import Papa from 'papaparse';
import { readSheet } from 'read-excel-file/node';
import { and, eq, inArray } from 'drizzle-orm';
import { z } from 'zod';
import type { Db } from '@/db';
import { categories, users } from '@/db/schema';
import { getQueue } from '@/jobs/queues';
import type { Actor } from '@/server/auth/actor';
import { requirePermission } from '@/server/rbac/require';
import { audit } from './audit';
import { insertMember, memberInput, sendMemberInvite, type MemberInput } from './members';

/**
 * Bulk import of the roster (FR-MEM-003): read CSV/XLSX → preview with row errors → on confirm a
 * `system` job creates the valid rows. Rows are validated again in the job, so nothing the browser
 * sends back is trusted.
 */

export const MAX_IMPORT_BYTES = 2 * 1024 * 1024;
export const MAX_IMPORT_ROWS = 2000;

export class ImportError extends Error {
  name = 'ImportError';
}

/** Template columns, in order. Matching ignores case, spaces and punctuation. */
export const IMPORT_COLUMNS = ['Name', 'Business name', 'Email', 'Mobile', 'Category', 'City', 'Joined on'];

const COLUMN_KEYS: Record<string, keyof Omit<RawRow, 'line'>> = {
  name: 'name',
  fullname: 'name',
  membername: 'name',
  businessname: 'businessName',
  business: 'businessName',
  company: 'businessName',
  email: 'email',
  emailaddress: 'email',
  mobile: 'mobile',
  mobilenumber: 'mobile',
  phone: 'mobile',
  category: 'category',
  city: 'city',
  joinedon: 'joinedOn',
  joined: 'joinedOn',
  registeredon: 'joinedOn',
  registrationdate: 'joinedOn',
};

export const rawRow = z.object({
  line: z.number().int().positive(),
  name: z.string().max(500),
  businessName: z.string().max(500),
  email: z.string().max(500),
  mobile: z.string().max(100),
  category: z.string().max(200),
  city: z.string().max(200),
  joinedOn: z.string().max(100),
});
export type RawRow = z.infer<typeof rawRow>;

export type CheckedRow = {
  raw: RawRow;
  errors: string[];
  input?: MemberInput & { categoryId: number | null };
};

const isoDate = (d: Date) => d.toISOString().slice(0, 10);

/** Read a CSV or XLSX upload into a grid of strings. */
export async function readRoster(fileName: string, bytes: Uint8Array): Promise<string[][]> {
  if (!bytes.length) throw new ImportError('The file is empty.');
  if (bytes.length > MAX_IMPORT_BYTES) throw new ImportError('The file is larger than 2 MB.');
  if (/\.csv$/i.test(fileName)) {
    const text = new TextDecoder('utf-8').decode(bytes).replace(/^﻿/, '');
    return Papa.parse<string[]>(text, { skipEmptyLines: 'greedy' }).data;
  }
  if (/\.xlsx$/i.test(fileName)) {
    // An .xlsx is a ZIP: check the signature rather than trusting the extension.
    if (bytes[0] !== 0x50 || bytes[1] !== 0x4b) throw new ImportError('This isn’t a valid Excel file.');
    try {
      const data = await readSheet(Buffer.from(bytes), { worker: false });
      return data.map((row) =>
        row.map((c) => (c === null || c === undefined ? '' : c instanceof Date ? isoDate(c) : String(c))),
      );
    } catch {
      throw new ImportError('We couldn’t read this Excel file. Save it again as .xlsx or .csv.');
    }
  }
  throw new ImportError('Upload a .csv or .xlsx file.');
}

/** First non-empty row is the header. Lines are spreadsheet row numbers, for the error report. */
export function toRawRows(grid: string[][]): RawRow[] {
  const start = grid.findIndex((r) => r.some((c) => c.trim()));
  if (start < 0) throw new ImportError('The file has no rows.');
  const keys = (grid[start] ?? []).map((h) => COLUMN_KEYS[h.toLowerCase().replace(/[^a-z]/g, '')]);
  for (const [key, label] of [
    ['name', 'Name'],
    ['businessName', 'Business name'],
    ['email', 'Email'],
  ] as const)
    if (!keys.includes(key)) throw new ImportError(`The file needs a “${label}” column. Use the template.`);

  const rows: RawRow[] = [];
  grid.slice(start + 1).forEach((cells, i) => {
    if (!cells.some((c) => c.trim())) return;
    const row: RawRow = {
      line: start + i + 2,
      name: '',
      businessName: '',
      email: '',
      mobile: '',
      category: '',
      city: '',
      joinedOn: '',
    };
    keys.forEach((k, j) => {
      if (k && !row[k]) row[k] = (cells[j] ?? '').trim().slice(0, 500);
    });
    rows.push(row);
  });
  if (!rows.length) throw new ImportError('The file has a header but no members.');
  if (rows.length > MAX_IMPORT_ROWS)
    throw new ImportError(`Import at most ${MAX_IMPORT_ROWS} members at a time.`);
  return rows;
}

/** DD/MM/YYYY (also - or .) or YYYY-MM-DD → YYYY-MM-DD; '' stays ''; anything else → null. */
export function parseImportDate(v: string): string | null {
  const s = v.trim();
  if (!s) return '';
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s);
  const dmy = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(s);
  const [y, mo, d] = (iso ? [iso[1], iso[2], iso[3]] : dmy ? [dmy[3], dmy[2], dmy[1]] : []).map(Number);
  if (!y || !mo || !d) return null;
  const date = new Date(Date.UTC(y, mo - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== mo - 1 || date.getUTCDate() !== d) return null;
  return isoDate(date);
}

/** Same rules as the add-member form, plus duplicates inside the file and against the chapter. */
export async function checkRows(db: Db, chapterId: number, rows: RawRow[]): Promise<CheckedRow[]> {
  const cats = await db
    .select({ id: categories.id, name: categories.name })
    .from(categories)
    .where(eq(categories.chapterId, chapterId));
  const catByName = new Map(cats.map((c) => [c.name.toLowerCase(), c.id]));

  const checked: CheckedRow[] = rows.map((raw) => {
    const errors: string[] = [];
    const joined = parseImportDate(raw.joinedOn);
    if (joined === null) errors.push('Joined on: use DD/MM/YYYY or YYYY-MM-DD');
    let categoryId: number | null = null;
    if (raw.category) {
      categoryId = catByName.get(raw.category.toLowerCase()) ?? null;
      if (!categoryId) errors.push(`Category “${raw.category}” doesn’t exist yet`);
    }
    const parsed = memberInput.safeParse({
      name: raw.name,
      businessName: raw.businessName,
      email: raw.email,
      mobile: raw.mobile,
      city: raw.city,
      registeredOn: joined ?? '',
    });
    if (!parsed.success) errors.push(...parsed.error.issues.map((i) => i.message));
    return { raw, errors, input: parsed.success ? { ...parsed.data, categoryId } : undefined };
  });

  const emails = [...new Set(checked.flatMap((r) => (r.input ? [r.input.email] : [])))];
  const mobiles = [...new Set(checked.flatMap((r) => (r.input?.mobile ? [r.input.mobile] : [])))];
  const takenEmails = new Set(
    emails.length
      ? (
          await db
            .select({ email: users.email })
            .from(users)
            .where(and(eq(users.chapterId, chapterId), inArray(users.email, emails)))
        ).map((u) => u.email.toLowerCase())
      : [],
  );
  const takenMobiles = new Set(
    mobiles.length
      ? (await db.select({ mobile: users.mobile }).from(users).where(inArray(users.mobile, mobiles))).map(
          (u) => u.mobile,
        )
      : [],
  );

  const seenEmail = new Map<string, number>();
  const seenMobile = new Map<string, number>();
  for (const r of checked) {
    if (!r.input) continue;
    const { email, mobile } = r.input;
    if (takenEmails.has(email)) r.errors.push('This email is already a member');
    else if (seenEmail.has(email)) r.errors.push(`Same email as row ${seenEmail.get(email)}`);
    else seenEmail.set(email, r.raw.line);
    if (mobile) {
      if (takenMobiles.has(mobile)) r.errors.push('This mobile number is already in use');
      else if (seenMobile.has(mobile)) r.errors.push(`Same mobile as row ${seenMobile.get(mobile)}`);
      else seenMobile.set(mobile, r.raw.line);
    }
  }
  return checked;
}

/** Preview step: parse and check, save nothing. */
export async function previewImport(db: Db, actor: Actor | null, fileName: string, bytes: Uint8Array) {
  const me = await requirePermission(db, actor, 'member.create');
  return checkRows(db, me.chapterId, toRawRows(await readRoster(fileName, bytes)));
}

export type ImportJobData = { chapterId: number; actorUserId: string; rows: RawRow[]; invite: boolean };
export type ImportResult = {
  created: number;
  invited: number;
  skipped: { line: number; email: string; reason: string }[];
};

/** Confirm step: queue the import (runs in the worker). Returns the job id for the progress page. */
export async function startImport(db: Db, actor: Actor | null, rows: unknown, invite: boolean) {
  const me = await requirePermission(db, actor, 'member.create');
  const parsed = z.array(rawRow).min(1).max(MAX_IMPORT_ROWS).parse(rows);
  const data: ImportJobData = { chapterId: me.chapterId, actorUserId: me.userId, rows: parsed, invite };
  // One attempt: a retry would report the first attempt's members as duplicates.
  // Roster data stays in Redis for a day only.
  const job = await getQueue('system').add('members.import', data, {
    attempts: 1,
    removeOnComplete: { age: 86_400 },
    removeOnFail: { age: 86_400 },
  });
  return String(job.id);
}

/** Runs in the worker. Re-checks every row against the database as it is now. */
export async function runImport(
  db: Db,
  actor: Actor | null,
  rows: RawRow[],
  invite: boolean,
  onProgress: (done: number) => Promise<void> = async () => {},
): Promise<ImportResult> {
  const me = await requirePermission(db, actor, 'member.create');
  const checked = await checkRows(db, me.chapterId, rows);
  const result: ImportResult = { created: 0, invited: 0, skipped: [] };
  for (const [i, r] of checked.entries()) {
    if (!r.input || r.errors.length) {
      result.skipped.push({ line: r.raw.line, email: r.raw.email, reason: r.errors.join('; ') });
    } else {
      try {
        const { memberId } = await insertMember(db, { chapterId: me.chapterId, ...r.input });
        await audit(db, {
          chapterId: me.chapterId,
          actorUserId: me.userId,
          action: 'member.created',
          targetType: 'member',
          targetId: memberId,
          after: { ...r.input, source: 'import' },
        });
        result.created++;
        if (invite) {
          // A failed email doesn't undo the member; the LT can resend from the member page.
          await sendMemberInvite(db, me, memberId).then(
            () => result.invited++,
            () => {},
          );
        }
      } catch (e) {
        // Unique key hit by a member added while the import ran.
        const err = e as { code?: string; cause?: { code?: string } };
        if ((err.code ?? err.cause?.code) !== 'ER_DUP_ENTRY') throw e;
        result.skipped.push({ line: r.raw.line, email: r.raw.email, reason: 'Already a member' });
      }
    }
    if (i % 10 === 9 || i === checked.length - 1) await onProgress(i + 1);
  }
  await audit(db, {
    chapterId: me.chapterId,
    actorUserId: me.userId,
    action: 'member.imported',
    after: { rows: rows.length, created: result.created, skipped: result.skipped.length, invite },
  });
  return result;
}

export type ImportStatus = {
  state: string;
  done: number;
  total: number;
  result: ImportResult | null;
  failed: boolean;
};

/** Progress page: only jobs of the viewer's chapter. */
export async function getImportStatus(
  db: Db,
  actor: Actor | null,
  jobId: string,
): Promise<ImportStatus | null> {
  const me = await requirePermission(db, actor, 'member.create');
  const job = await getQueue('system').getJob(jobId);
  if (!job || job.name !== 'members.import') return null;
  const data = job.data as ImportJobData;
  if (data.chapterId !== me.chapterId) return null;
  const state = await job.getState();
  return {
    state,
    done: typeof job.progress === 'number' ? job.progress : 0,
    total: data.rows.length,
    result: (job.returnvalue as ImportResult | null) ?? null,
    failed: state === 'failed',
  };
}
