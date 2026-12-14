'use client';

import { useEffect, useId, useRef, type ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { Icon } from './icon';

type OverlayProps = {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children?: ReactNode;
  footer?: ReactNode;
};

/** Native <dialog>: focus trap, Esc to close and top layer for free. Named by its title. */
function useDialog(open: boolean) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return { ref, titleId: `${id}-t`, descId: `${id}-d` };
}

function Header({
  title,
  description,
  onClose,
  titleId,
  descId,
}: Pick<OverlayProps, 'title' | 'description' | 'onClose'> & { titleId: string; descId: string }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="min-w-0">
        <h2 id={titleId} className="text-lg font-extrabold text-ink">
          {title}
        </h2>
        {description && (
          <p id={descId} className="mt-0.5 text-sm text-muted">
            {description}
          </p>
        )}
      </div>
      <button
        type="button"
        onClick={onClose}
        aria-label="Close"
        className="-mt-1 -mr-2 inline-flex size-11 flex-none items-center justify-center rounded-full text-xl text-muted hover:bg-tint"
      >
        <Icon name="close" />
      </button>
    </div>
  );
}

const base =
  'm-0 max-h-none max-w-none bg-surface p-0 text-ink backdrop:bg-brand-deep/45 backdrop:backdrop-blur-[2px] open:flex flex-col';

/** Centred confirmation dialog. */
export function Dialog({ open, onClose, title, description, children, footer }: OverlayProps) {
  const { ref, titleId, descId } = useDialog(open);
  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      aria-describedby={description ? descId : undefined}
      onClose={(e) => e.target === e.currentTarget && onClose()} // a nested dialog closing must not close this one
      onClick={(e) => e.target === e.currentTarget && onClose()}
      className={cn(base, 'inset-0 m-auto w-[min(440px,calc(100vw-32px))] gap-4 rounded-sheet p-6 shadow-md')}
    >
      <Header title={title} description={description} onClose={onClose} titleId={titleId} descId={descId} />
      <div>{children}</div>
      {footer && <div className="flex flex-wrap justify-end gap-2">{footer}</div>}
    </dialog>
  );
}

/**
 * Bottom sheet on phones, right-side panel from 1024px (plan/11 §2).
 * ponytail: no swipe-to-close or back-button handling yet; added with the native-feel layer in 3A.
 */
export function BottomSheet({ open, onClose, title, description, children, footer }: OverlayProps) {
  const { ref, titleId, descId } = useDialog(open);
  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      aria-describedby={description ? descId : undefined}
      onClose={(e) => e.target === e.currentTarget && onClose()} // a nested dialog closing must not close this one
      onClick={(e) => e.target === e.currentTarget && onClose()}
      className={cn(
        base,
        'top-auto bottom-0 left-0 w-full max-h-[92dvh] overscroll-contain rounded-t-sheet shadow-up',
        'lg:top-0 lg:right-0 lg:left-auto lg:h-dvh lg:max-h-none lg:w-[420px] lg:rounded-none lg:rounded-l-sheet',
      )}
    >
      <div aria-hidden="true" className="flex justify-center pt-2.5 lg:hidden">
        <span className="h-1.5 w-10 rounded-full bg-line-strong" />
      </div>
      <div className="px-5 pt-3 lg:px-6 lg:pt-6">
        <Header title={title} description={description} onClose={onClose} titleId={titleId} descId={descId} />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4 lg:px-6">{children}</div>
      {footer && (
        <div className="flex gap-2 border-t border-line px-5 pt-3 pb-[max(12px,var(--sab))] lg:px-6">
          {footer}
        </div>
      )}
    </dialog>
  );
}
