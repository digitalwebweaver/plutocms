'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import type { Route } from 'next';
import { Input, Select } from '@/components/ui/field';

/** Search + sort for the member list. Plain GET form, so it also works before JS loads. */
export function MemberSearch({ q, sort }: { q: string; sort: string }) {
  const router = useRouter();
  const path = usePathname();
  const params = useSearchParams();
  const set = (key: string, value: string) => {
    const p = new URLSearchParams(params);
    if (value) p.set(key, value);
    else p.delete(key);
    router.replace(`${path}${p.size ? `?${p}` : ''}` as Route);
  };
  return (
    <form role="search" action={path} className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
      {params.get('status') && <input type="hidden" name="status" value={params.get('status') ?? ''} />}
      <label htmlFor="member-q" className="sr-only">
        Search members
      </label>
      <Input
        id="member-q"
        name="q"
        type="search"
        icon="search"
        defaultValue={q}
        placeholder="Search name, business, category"
        className="sm:w-80"
        enterKeyHint="search"
      />
      <label htmlFor="member-sort" className="sr-only">
        Sort by
      </label>
      <Select
        id="member-sort"
        name="sort"
        defaultValue={sort}
        onChange={(e) => set('sort', e.target.value === 'name' ? '' : e.target.value)}
        className="sm:w-48"
      >
        <option value="name">Sort: Name</option>
        <option value="business">Sort: Business</option>
        <option value="registered">Sort: Newest members</option>
        <option value="completeness">Sort: Profile completeness</option>
      </Select>
    </form>
  );
}
