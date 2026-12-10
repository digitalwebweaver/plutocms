'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { toast } from '@/components/ui/toast';
import { checkSlugAction, requestSlugAction } from '@/server/actions/slugs';

type Check = Awaited<ReturnType<typeof checkSlugAction>>;

/** FR-SLUG-001/002: pick an address with live availability and suggestions. */
export function SlugForm({
  memberId,
  domain,
  current,
  pending,
  cooldownDays,
  suggestion,
}: {
  memberId: number;
  domain: string;
  current: string | null;
  pending: string | null;
  cooldownDays: number;
  suggestion: string;
}) {
  const router = useRouter();
  const [value, setValue] = useState(pending ?? current ?? suggestion);
  const [check, setCheck] = useState<Check | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, start] = useTransition();

  useEffect(() => {
    const v = value.trim().toLowerCase();
    if (!v || v === current) return setCheck(null);
    const t = setTimeout(async () => setCheck(await checkSlugAction(memberId, v)), 350);
    return () => clearTimeout(t);
  }, [value, current, memberId]);

  const ok = check?.ok === true;
  const blocked = cooldownDays > 0;
  return (
    <div className="flex flex-col gap-4">
      <label htmlFor="slug" className="text-[13.5px] font-bold text-ink">
        Your page address
      </label>
      <div className="flex min-h-12 items-center overflow-hidden rounded-input border border-line-strong bg-tint focus-within:border-brand-2 focus-within:bg-surface focus-within:shadow-focus">
        <span className="pl-3.5 text-[15px] text-muted whitespace-nowrap select-none">{domain}/</span>
        <input
          id="slug"
          value={value}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          maxLength={40}
          aria-describedby="slug-status"
          onChange={(e) => {
            setError(null);
            setValue(e.target.value.toLowerCase().replace(/\s+/g, '-'));
          }}
          className="min-w-0 flex-1 bg-transparent py-3 pr-3.5 text-[15px] font-semibold text-ink outline-none"
        />
      </div>
      <p id="slug-status" role="status" aria-live="polite" className="min-h-6 text-sm">
        {value.trim() === current ? (
          <span className="text-muted">This is your current address.</span>
        ) : check?.ok ? (
          <span className="flex items-center gap-1.5 font-semibold text-success">
            <Icon name="check" /> Available
          </span>
        ) : check && 'message' in check ? (
          <span className="font-semibold text-danger">{check.message}</span>
        ) : null}
      </p>
      {check && !check.ok && 'suggestions' in check && check.suggestions.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm text-muted">Try:</span>
          {check.suggestions.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setValue(s)}
              className="rounded-full bg-brand-soft px-3 py-1.5 text-sm font-bold text-brand hover:bg-brand hover:text-white"
            >
              {s}
            </button>
          ))}
        </div>
      )}
      {error && (
        <p role="alert" className="rounded-input bg-danger-soft px-4 py-3 text-sm font-semibold text-danger">
          {error}
        </p>
      )}
      {blocked ? (
        <p className="rounded-input bg-accent-soft px-4 py-3 text-sm font-semibold text-warning">
          You changed your address recently. You can change it again in {cooldownDays}{' '}
          {cooldownDays === 1 ? 'day' : 'days'}.
        </p>
      ) : (
        <Button
          className="self-start"
          disabled={!ok}
          loading={saving}
          onClick={() =>
            start(async () => {
              const res = await requestSlugAction(memberId, value.trim());
              if (res.ok) {
                toast(res.message ?? 'Saved');
                router.refresh();
              } else setError(res.error ?? 'Couldn’t save.');
            })
          }
        >
          {current ? 'Change my address' : 'Request this address'}
        </Button>
      )}
    </div>
  );
}
