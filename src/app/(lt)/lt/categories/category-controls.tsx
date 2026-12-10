'use client';

import { useActionState, useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Field, Input, Select } from '@/components/ui/field';
import { BottomSheet } from '@/components/ui/overlay';
import { toast } from '@/components/ui/toast';
import {
  createCategoryAction,
  mergeCategoryAction,
  renameCategoryAction,
  type ActionState,
} from '@/server/actions/members';

type Category = { id: number; name: string; slug: string; schemaType: string; members: number };

const typeLabel = (t: string) => t.replace(/([a-z])([A-Z])/g, '$1 $2');

function useToastOnDone(state: ActionState, done?: () => void) {
  useEffect(() => {
    if (state.ok && state.message) {
      toast(state.message);
      done?.();
    }
  }, [state, done]);
}

export function AddCategoryForm({ schemaTypes }: { schemaTypes: string[] }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(createCategoryAction, {});
  useToastOnDone(state);
  return (
    <form action={action} className="flex flex-col gap-4" noValidate key={state.ok ? state.message : 'f'}>
      <Field id="cat-name" label="Name" error={state.fieldErrors?.name}>
        <Input
          id="cat-name"
          name="name"
          placeholder="e.g. Interior Designers"
          invalid={!!state.fieldErrors?.name}
        />
      </Field>
      <Field
        id="cat-type"
        label="Business type for search engines"
        hint="Helps Google understand the business."
      >
        <Select id="cat-type" name="schemaType" defaultValue="LocalBusiness">
          {schemaTypes.map((t) => (
            <option key={t} value={t}>
              {typeLabel(t)}
            </option>
          ))}
        </Select>
      </Field>
      <div>
        <Button type="submit" loading={pending}>
          Add category
        </Button>
      </div>
    </form>
  );
}

export function CategoryRow({
  category,
  others,
  schemaTypes,
}: {
  category: Category;
  others: Category[];
  schemaTypes: string[];
}) {
  const [mode, setMode] = useState<'rename' | 'merge' | null>(null);
  const close = () => setMode(null);
  const [renamed, rename, renaming] = useActionState<ActionState, FormData>(
    renameCategoryAction.bind(null, category.id),
    {},
  );
  const [merged, merge, merging] = useActionState<ActionState, FormData>(
    mergeCategoryAction.bind(null, category.id),
    {},
  );
  useToastOnDone(renamed, close);
  useToastOnDone(merged, close);

  return (
    <li className="flex items-center gap-3 px-5 py-3">
      <span className="min-w-0 flex-1">
        <span className="block font-semibold text-ink">{category.name}</span>
        <span className="block text-[13px] text-muted">
          {category.members} member{category.members === 1 ? '' : 's'} · {typeLabel(category.schemaType)}
        </span>
      </span>
      <Button
        variant="ghost"
        size="sm"
        onClick={() => setMode('rename')}
        aria-label={`Rename ${category.name}`}
      >
        Rename
      </Button>
      {others.length > 0 && (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setMode('merge')}
          aria-label={`Merge ${category.name}`}
        >
          Merge
        </Button>
      )}

      <BottomSheet open={mode === 'rename'} onClose={close} title={`Rename “${category.name}”`}>
        <form action={rename} className="flex flex-col gap-4" noValidate>
          <Field id={`rn-${category.id}`} label="Name" error={renamed.fieldErrors?.name}>
            <Input
              id={`rn-${category.id}`}
              name="name"
              defaultValue={category.name}
              invalid={!!renamed.fieldErrors?.name}
            />
          </Field>
          <Field id={`rt-${category.id}`} label="Business type for search engines">
            <Select id={`rt-${category.id}`} name="schemaType" defaultValue={category.schemaType}>
              {schemaTypes.map((t) => (
                <option key={t} value={t}>
                  {typeLabel(t)}
                </option>
              ))}
            </Select>
          </Field>
          <Button type="submit" block loading={renaming}>
            Save
          </Button>
        </form>
      </BottomSheet>

      <BottomSheet
        open={mode === 'merge'}
        onClose={close}
        title={`Merge “${category.name}”`}
        description={`Its ${category.members} member${category.members === 1 ? '' : 's'} move to the category you choose, then “${category.name}” is removed.`}
      >
        <form action={merge} className="flex flex-col gap-4" noValidate>
          {merged.fieldErrors?.into && (
            <p className="text-sm font-semibold text-danger">{merged.fieldErrors.into}</p>
          )}
          <Field id={`mg-${category.id}`} label="Merge into">
            <Select id={`mg-${category.id}`} name="into" defaultValue={others[0]?.id}>
              {others.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name}
                </option>
              ))}
            </Select>
          </Field>
          <Button type="submit" variant="destructive" block loading={merging}>
            Merge categories
          </Button>
        </form>
      </BottomSheet>
    </li>
  );
}
