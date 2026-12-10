/** 2B acceptance: bulk import (FR-MEM-003). */
import { randomUUID } from 'node:crypto';
import { and, eq, inArray } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import { createDb } from '../../src/db';
import { auditLogs, categories, ltTerms, users } from '../../src/db/schema';
import { seedBase } from '../../src/db/seed';
import { addDays, todayIn } from '../../src/lib/format';
import { getActor, type Actor } from '../../src/server/auth/actor';
import { ForbiddenError } from '../../src/server/rbac/require';
import { acceptInvite, createInvite } from '../../src/server/services/invites';
import { checkRows, previewImport, runImport, type RawRow } from '../../src/server/services/member-import';
import { insertMember } from '../../src/server/services/members';
import { makeXlsx } from '../fixtures/xlsx';

const db = createDb(inject('dbUrl'));
let chapterId = 0;
let secretary: Actor;
let member: Actor;
let categoryName = '';

async function person(lt: boolean) {
  const { userId } = await insertMember(db, {
    chapterId,
    name: 'Person',
    email: `imp-${randomUUID()}@test.local`,
    businessName: 'P Co',
  });
  const { token } = await createInvite(db, { userId });
  await acceptInvite(db, token, 'mango river cycle tea');
  if (lt) {
    await db.insert(ltTerms).values({
      chapterId,
      userId,
      role: 'secretary',
      startsOn: addDays(todayIn(), -1),
      endsOn: addDays(todayIn(), 30),
    });
    await db.update(users).set({ twoFactorEnabled: true }).where(eq(users.id, userId));
  }
  return (await getActor(db, userId)) as Actor;
}

beforeAll(async () => {
  ({ chapterId } = await seedBase(db, {
    chapterDomain: 'import.lvbpluto.local',
    superAdminEmail: 'owner-import@test.local',
  }));
  secretary = await person(true);
  member = await person(false);
  categoryName = `Import Cat ${randomUUID().slice(0, 6)}`;
  await db.insert(categories).values({ chapterId, name: categoryName, slug: randomUUID().slice(0, 12) });
});
afterAll(() => db.$client.end());

const tag = () => randomUUID().slice(0, 8);
const row = (i: number, over: Partial<RawRow> = {}): RawRow => ({
  line: i + 2,
  name: `Member ${i}`,
  businessName: `Business ${i}`,
  email: `bulk-${tag()}-${i}@test.local`,
  mobile: '',
  category: '',
  city: 'Vadodara',
  joinedOn: '01/04/2024',
  ...over,
});

describe('bulk import (FR-MEM-003)', () => {
  it('30 rows with a bad email and a duplicate → 2 reported, 28 created, audited', async () => {
    const rows = Array.from({ length: 30 }, (_, i) => row(i));
    rows[4] = row(4, { email: 'not-an-email' });
    rows[9] = row(9, { email: rows[3]?.email ?? '' });

    const checked = await checkRows(db, chapterId, rows);
    expect(checked.filter((r) => r.errors.length).map((r) => [r.raw.line, r.errors])).toEqual([
      [6, ['Enter a valid email address']],
      [11, ['Same email as row 5']],
    ]);

    const progress: number[] = [];
    const result = await runImport(db, secretary, rows, false, async (n) => {
      progress.push(n);
    });
    expect(result.created).toBe(28);
    expect(result.skipped.map((s) => s.line)).toEqual([6, 11]);
    expect(progress.at(-1)).toBe(30);

    const created = await db
      .select({ status: users.status })
      .from(users)
      .where(
        inArray(
          users.email,
          rows.map((r) => r.email.toLowerCase()),
        ),
      );
    expect(created).toHaveLength(28);
    expect(new Set(created.map((u) => u.status))).toEqual(new Set(['invited']));
    const [summary] = await db
      .select()
      .from(auditLogs)
      .where(and(eq(auditLogs.action, 'member.imported'), eq(auditLogs.actorUserId, secretary.userId)));
    expect(summary?.after).toMatchObject({ rows: 30, created: 28, skipped: 2 });
  });

  it('flags existing members, unknown categories, bad and future dates, bad mobiles', async () => {
    const [existing] = await db.select({ email: users.email }).from(users).where(eq(users.id, member.userId));
    const rows = [
      row(0, { email: existing?.email ?? '' }),
      row(1, { category: 'No Such Category' }),
      row(2, { joinedOn: '31/02/2024' }),
      row(3, { joinedOn: addDays(todayIn(), 5) }),
      row(4, { mobile: '123' }),
      row(5, {
        category: categoryName.toUpperCase(),
        joinedOn: '2024-08-15',
        mobile: '98250 4' + tag().replace(/\D/g, '').padEnd(4, '1').slice(0, 4),
      }),
    ];
    const checked = await checkRows(db, chapterId, rows);
    expect(checked.map((r) => r.errors)).toEqual([
      ['This email is already a member'],
      ['Category “No Such Category” doesn’t exist yet'],
      ['Joined on: use DD/MM/YYYY or YYYY-MM-DD'],
      ['Registration date can’t be in the future'],
      ['Enter a valid mobile number'],
      [],
    ]);
    expect(checked[5]?.input).toMatchObject({ registeredOn: '2024-08-15', categoryId: expect.any(Number) });
  });

  it('re-checks in the job: a row that became a duplicate after preview is skipped', async () => {
    const r = row(0);
    await runImport(db, secretary, [r], false);
    const again = await runImport(db, secretary, [r], false);
    expect(again).toMatchObject({
      created: 0,
      skipped: [{ line: 2, reason: 'This email is already a member' }],
    });
  });

  it('preview reads an XLSX file and saves nothing', async () => {
    const email = `xlsx-${tag()}@test.local`;
    const rows = await previewImport(
      db,
      secretary,
      'roster.xlsx',
      makeXlsx([
        ['Name', 'Business name', 'Email', 'Joined on'],
        ['Xena Patel', 'Patel Pharma', email, '15/08/2024'],
      ]),
    );
    expect(rows).toHaveLength(1);
    expect(rows[0]?.errors).toEqual([]);
    expect(await db.select().from(users).where(eq(users.email, email))).toHaveLength(0);
  });

  it('600 rows import with progress reported every 10 rows', { timeout: 120_000 }, async () => {
    const rows = Array.from({ length: 600 }, (_, i) => row(i));
    const progress: number[] = [];
    const result = await runImport(db, secretary, rows, false, async (n) => {
      progress.push(n);
    });
    expect(result.created).toBe(600);
    expect(progress).toHaveLength(60);
    expect(progress.at(-1)).toBe(600);
  });

  it('members can’t preview or import', async () => {
    await expect(previewImport(db, member, 'r.csv', new TextEncoder().encode('Name'))).rejects.toThrow(
      ForbiddenError,
    );
    await expect(runImport(db, member, [row(0)], false)).rejects.toThrow(ForbiddenError);
  });
});
