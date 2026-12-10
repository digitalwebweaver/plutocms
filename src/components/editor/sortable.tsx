'use client';

import { useRef, useState, type ReactNode } from 'react';
import { Icon } from '@/components/ui/icon';
import { cn } from '@/lib/cn';

/**
 * Vertical drag-to-reorder (FR-APP-010): drag the handle with a finger or mouse, or focus it and use the
 * arrow keys. The list reorders live; `onReorder` gets the final order when the drag ends.
 */
export function SortableList<T>({
  items,
  keyOf,
  labelOf,
  onReorder,
  render,
  label,
}: {
  items: T[];
  keyOf: (item: T) => string;
  labelOf: (item: T) => string;
  onReorder: (items: T[]) => void;
  render: (item: T, handle: ReactNode) => ReactNode;
  label: string;
}) {
  const [order, setOrder] = useState(items);
  const [dragging, setDragging] = useState<string | null>(null);
  const [live, setLive] = useState('');
  const refs = useRef(new Map<string, HTMLLIElement>());
  const orderRef = useRef(order);
  orderRef.current = order;
  // New items from the server (after an add/delete) replace the local order.
  const sig = items.map(keyOf).join('|');
  const lastSig = useRef(sig);
  if (lastSig.current !== sig) {
    lastSig.current = sig;
    setOrder(items);
  }

  const move = (key: string, to: number) => {
    const cur = orderRef.current;
    const from = cur.findIndex((i) => keyOf(i) === key);
    if (from < 0 || to < 0 || to >= cur.length || to === from) return cur;
    const next = [...cur];
    const [it] = next.splice(from, 1);
    next.splice(to, 0, it as T);
    setOrder(next);
    orderRef.current = next;
    setLive(`${labelOf(it as T)}, position ${to + 1} of ${next.length}`);
    return next;
  };

  const handle = (item: T) => {
    const key = keyOf(item);
    return (
      <button
        type="button"
        aria-label={`Reorder ${labelOf(item)}`}
        aria-describedby="sortable-help"
        className="inline-flex size-11 flex-none cursor-grab touch-none items-center justify-center rounded-chip text-xl text-subtle hover:bg-tint active:cursor-grabbing"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          setDragging(key);
        }}
        onPointerMove={(e) => {
          if (dragging !== key) return;
          const cur = orderRef.current;
          const target = cur.findIndex((i) => {
            const r = refs.current.get(keyOf(i))?.getBoundingClientRect();
            return r ? e.clientY < r.top + r.height / 2 : false;
          });
          const from = cur.findIndex((i) => keyOf(i) === key);
          const to = target < 0 ? cur.length - 1 : target > from ? target - 1 : target;
          move(key, to);
        }}
        onPointerUp={() => {
          if (dragging === key) onReorder(orderRef.current);
          setDragging(null);
        }}
        onPointerCancel={() => setDragging(null)}
        onKeyDown={(e) => {
          if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
          e.preventDefault();
          const before = orderRef.current;
          const from = before.findIndex((i) => keyOf(i) === key);
          const next = move(key, from + (e.key === 'ArrowUp' ? -1 : 1));
          if (next !== before) onReorder(next);
        }}
      >
        <Icon name="dots" className="rotate-90" />
      </button>
    );
  };

  return (
    <>
      <p id="sortable-help" className="sr-only">
        Drag, or press the arrow keys, to move.
      </p>
      <p className="sr-only" aria-live="assertive">
        {live}
      </p>
      <ol className="flex flex-col gap-2" aria-label={label}>
        {order.map((item) => {
          const key = keyOf(item);
          return (
            <li
              key={key}
              ref={(el) => {
                if (el) refs.current.set(key, el);
                else refs.current.delete(key);
              }}
              className={cn(
                'transition-[box-shadow,transform] duration-150',
                dragging === key && 'relative z-10 scale-[1.01] rounded-card shadow-lg',
              )}
            >
              {render(item, handle(item))}
            </li>
          );
        })}
      </ol>
    </>
  );
}
