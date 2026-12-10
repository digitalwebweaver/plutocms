import { and, asc, count, eq, ne } from 'drizzle-orm';
import { z } from 'zod';
import type { Db } from '@/db';
import { categories, members } from '@/db/schema';
import type { Actor } from '@/server/auth/actor';
import { requirePermission } from '@/server/rbac/require';
import { audit } from './audit';

/** Business categories (FR-MEM-010): a managed list used by members and the public directory. */

/** schema.org types offered for structured data (FR-SEO-005); LocalBusiness when unsure. */
export const SCHEMA_TYPES = [
  'LocalBusiness',
  'ProfessionalService',
  'MedicalBusiness',
  'FinancialService',
  'LegalService',
  'HomeAndConstructionBusiness',
  'Store',
  'FoodEstablishment',
  'AutomotiveBusiness',
  'EducationalOrganization',
] as const;

export class CategoryError extends Error {
  constructor(
    message: string,
    readonly field?: string,
  ) {
    super(message);
    this.name = 'CategoryError';
  }
}

const slugify = (s: string) =>
  s
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);

export const categoryInput = z.object({
  name: z.string().trim().min(2, 'Enter a category name').max(120),
  schemaType: z.enum(SCHEMA_TYPES).default('LocalBusiness'),
});

export async function listCategories(db: Db, chapterId: number) {
  return db
    .select({
      id: categories.id,
      name: categories.name,
      slug: categories.slug,
      schemaType: categories.schemaType,
      members: count(members.id),
    })
    .from(categories)
    .leftJoin(members, eq(members.categoryId, categories.id))
    .where(eq(categories.chapterId, chapterId))
    .groupBy(categories.id)
    .orderBy(asc(categories.name));
}

async function assertFreeSlug(db: Db, chapterId: number, slug: string, exceptId?: number) {
  if (!slug) throw new CategoryError('Use letters or numbers in the name', 'name');
  const [clash] = await db
    .select({ id: categories.id })
    .from(categories)
    .where(
      and(
        eq(categories.chapterId, chapterId),
        eq(categories.slug, slug),
        exceptId ? ne(categories.id, exceptId) : undefined,
      ),
    );
  if (clash) throw new CategoryError('A category with this name already exists', 'name');
}

export async function createCategory(db: Db, actor: Actor | null, raw: unknown) {
  const me = await requirePermission(db, actor, 'member.create');
  const input = categoryInput.parse(raw);
  const slug = slugify(input.name);
  await assertFreeSlug(db, me.chapterId, slug);
  const [res] = await db
    .insert(categories)
    .values({ chapterId: me.chapterId, name: input.name, slug, schemaType: input.schemaType });
  await audit(db, {
    chapterId: me.chapterId,
    actorUserId: me.userId,
    action: 'category.created',
    targetType: 'category',
    targetId: res.insertId,
    after: { ...input, slug },
  });
  return { id: res.insertId };
}

/** Rename keeps members attached; the URL slug follows the new name. */
export async function renameCategory(db: Db, actor: Actor | null, id: number, raw: unknown) {
  const me = await requirePermission(db, actor, 'member.create');
  const input = categoryInput.parse(raw);
  const [cat] = await db
    .select()
    .from(categories)
    .where(and(eq(categories.id, id), eq(categories.chapterId, me.chapterId)));
  if (!cat) throw new CategoryError('Category not found');
  const slug = slugify(input.name);
  await assertFreeSlug(db, me.chapterId, slug, id);
  await db
    .update(categories)
    .set({ name: input.name, slug, schemaType: input.schemaType })
    .where(eq(categories.id, id));
  // ponytail: a 301 from the old /members/<category> URL is added with the directory pages (5B).
  await audit(db, {
    chapterId: me.chapterId,
    actorUserId: me.userId,
    action: 'category.renamed',
    targetType: 'category',
    targetId: id,
    before: { name: cat.name, slug: cat.slug, schemaType: cat.schemaType },
    after: { ...input, slug },
  });
}

/** Merge: every member of `fromId` moves to `intoId`, then `fromId` is removed. */
export async function mergeCategories(db: Db, actor: Actor | null, fromId: number, intoId: number) {
  const me = await requirePermission(db, actor, 'member.create');
  if (fromId === intoId) throw new CategoryError('Choose a different category to merge into', 'into');
  const both = await db.select().from(categories).where(eq(categories.chapterId, me.chapterId));
  const from = both.find((c) => c.id === fromId);
  const into = both.find((c) => c.id === intoId);
  if (!from || !into) throw new CategoryError('Category not found');
  let moved = 0;
  await db.transaction(async (tx) => {
    const [res] = await tx.update(members).set({ categoryId: intoId }).where(eq(members.categoryId, fromId));
    moved = res.affectedRows;
    await tx.delete(categories).where(eq(categories.id, fromId));
  });
  await audit(db, {
    chapterId: me.chapterId,
    actorUserId: me.userId,
    action: 'category.merged',
    targetType: 'category',
    targetId: intoId,
    before: { from: from.name },
    after: { into: into.name, moved },
  });
  return { moved };
}
