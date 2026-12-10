import type { Metadata } from 'next';
import { AppBar, AppPage } from '@/components/app/app-shell';
import { Card } from '@/components/ui/card';
import { getDb } from '@/db';
import { requirePagePermission } from '@/server/auth/session';
import { listCategories, SCHEMA_TYPES } from '@/server/services/categories';
import { AddCategoryForm, CategoryRow } from './category-controls';

export const metadata: Metadata = { title: 'Categories', robots: { index: false } };

/** Business categories (FR-MEM-010): add, rename, merge. Used by members and the public directory. */
export default async function CategoriesPage() {
  const actor = await requirePagePermission('lt', 'member.create');
  const categories = await listCategories(getDb(), actor.chapterId);
  return (
    <>
      <AppBar title="Categories" back="/lt/members" />
      <AppPage
        title="Business categories"
        subtitle="Members pick one; the public directory groups members by these."
      >
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
          <Card className="p-0">
            <ul className="divide-y divide-line">
              {categories.map((c) => (
                <CategoryRow
                  key={c.id}
                  category={c}
                  others={categories.filter((o) => o.id !== c.id)}
                  schemaTypes={[...SCHEMA_TYPES]}
                />
              ))}
            </ul>
          </Card>
          <Card className="h-fit">
            <h2 className="mb-4 text-lg font-bold text-ink">Add a category</h2>
            <AddCategoryForm schemaTypes={[...SCHEMA_TYPES]} />
          </Card>
        </div>
      </AppPage>
    </>
  );
}
