'use client';

import type { Route } from 'next';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { Icon, type IconName } from '@/components/ui/icon';
import { StatusPill } from '@/components/ui/pills';
import { toast } from '@/components/ui/toast';
import { reorderSectionsAction, setSectionVisibleAction } from '@/server/actions/page';
import { SortableList } from './sortable';

export type LayoutRow = {
  type: string;
  title: string;
  required: boolean;
  visible: boolean;
  done?: boolean;
  icon: IconName;
};

/** FR-SITE-001/002: the page's sections in order. Hero first and the chapter footer last never move. */
export function LayoutList({ memberId, base, rows }: { memberId: number; base: string; rows: LayoutRow[] }) {
  const router = useRouter();
  const [, start] = useTransition();
  const [visible, setVisible] = useState(() => Object.fromEntries(rows.map((r) => [r.type, r.visible])));
  const hero = rows.find((r) => r.type === 'hero');
  const movable = rows.filter((r) => r.type !== 'hero');

  const fixed = (r: { title: string; href?: string; icon: IconName; note: string; done?: boolean }) => (
    <div className="flex min-h-16 items-center gap-3 rounded-card border border-line bg-surface px-3 py-2">
      <span
        className="inline-flex size-11 flex-none items-center justify-center text-subtle"
        title="Always in this place"
      >
        <Icon name="lock" />
      </span>
      <span className="inline-flex size-9 flex-none items-center justify-center rounded-chip bg-brand-soft text-lg text-brand">
        <Icon name={r.icon} />
      </span>
      {r.href ? (
        <Link href={r.href as Route} className="min-w-0 flex-1 font-semibold text-ink hover:text-brand">
          {r.title}
          <span className="block text-[13px] font-normal text-muted">{r.note}</span>
        </Link>
      ) : (
        <span className="min-w-0 flex-1 font-semibold text-ink">
          {r.title}
          <span className="block text-[13px] font-normal text-muted">{r.note}</span>
        </span>
      )}
      {r.done !== undefined && (
        <StatusPill status={r.done ? 'active' : 'pending'}>{r.done ? 'Done' : 'To do'}</StatusPill>
      )}
    </div>
  );

  return (
    <div className="flex flex-col gap-2">
      {hero &&
        fixed({
          title: hero.title,
          href: `${base}/hero`,
          icon: hero.icon,
          note: 'Always first',
          done: hero.done,
        })}
      <SortableList
        label="Page sections"
        items={movable}
        keyOf={(r) => r.type}
        labelOf={(r) => r.title}
        onReorder={(list) =>
          start(async () => {
            const res = await reorderSectionsAction(
              memberId,
              list.map((r) => r.type),
            );
            if (!res.ok) toast(res.error ?? 'Couldn’t save the order', 'error');
            router.refresh();
          })
        }
        render={(r, handle) => (
          <div
            className={`flex min-h-16 items-center gap-3 rounded-card border border-line bg-surface px-3 py-2 ${!visible[r.type] ? 'border-dashed bg-transparent' : ''}`}
          >
            {handle}
            <span className="inline-flex size-9 flex-none items-center justify-center rounded-chip bg-brand-soft text-lg text-brand">
              <Icon name={r.icon} />
            </span>
            <Link
              href={`${base}/${r.type}` as Route}
              className="min-w-0 flex-1 font-semibold text-ink hover:text-brand"
            >
              {r.title}
              <span className="block text-[13px] font-normal text-muted">
                {r.required ? 'Required' : visible[r.type] ? 'On your page' : 'Hidden'}
              </span>
            </Link>
            {r.required ? (
              <StatusPill status={r.done ? 'active' : 'pending'}>{r.done ? 'Done' : 'To do'}</StatusPill>
            ) : (
              <input
                type="checkbox"
                role="switch"
                aria-label={`Show ${r.title} on my page`}
                checked={!!visible[r.type]}
                onChange={(e) => {
                  const on = e.target.checked;
                  setVisible((v) => ({ ...v, [r.type]: on }));
                  start(async () => {
                    const res = await setSectionVisibleAction(memberId, r.type, on);
                    if (!res.ok) {
                      setVisible((v) => ({ ...v, [r.type]: !on }));
                      toast(res.error ?? 'Couldn’t save', 'error');
                    }
                  });
                }}
                className="relative h-7 w-12 flex-none cursor-pointer appearance-none rounded-full bg-line-strong transition-colors duration-200 before:absolute before:top-0.5 before:left-0.5 before:size-6 before:rounded-full before:bg-white before:shadow-sm before:transition-transform before:duration-200 checked:bg-brand checked:before:translate-x-5"
              />
            )}
          </div>
        )}
      />
      {fixed({
        title: 'Chapter footer',
        icon: 'building',
        note: 'Always last: your chapter, meeting day and links',
      })}
    </div>
  );
}
