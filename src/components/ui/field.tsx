import type {
  InputHTMLAttributes,
  ReactNode,
  Ref,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from 'react';
import { cn } from '@/lib/cn';
import { Icon, type IconName } from './icon';

/** Label above, control, helper or error below (design.md §2 Forms). */
export function Field({
  id,
  label,
  hint,
  error,
  optional,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  optional?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={id} className="text-[13.5px] font-bold text-ink">
        {label}
        {optional && <span className="font-medium text-muted"> (optional)</span>}
      </label>
      {children}
      {error ? (
        <p id={`${id}-error`} className="flex items-center gap-1.5 text-[13px] font-semibold text-danger">
          <Icon name="alert" /> {error}
        </p>
      ) : (
        hint && (
          <p id={`${id}-hint`} className="text-[13px] text-muted">
            {hint}
          </p>
        )
      )}
    </div>
  );
}

const control = cn(
  'w-full min-h-12 rounded-input border border-line-strong bg-tint px-3.5 text-base text-ink',
  'transition-[border-color,box-shadow,background-color] duration-200',
  'focus:border-brand-2 focus:bg-surface focus:shadow-focus focus:outline-none',
  'aria-invalid:border-danger aria-invalid:shadow-error',
  'disabled:cursor-not-allowed disabled:opacity-60',
);

const describedBy = (id?: string, error?: boolean) => (id ? `${id}-${error ? 'error' : 'hint'}` : undefined);

type InputProps = InputHTMLAttributes<HTMLInputElement> & { icon?: IconName; invalid?: boolean };

export function Input({ icon, invalid, className, id, ...rest }: InputProps) {
  const input = (
    <input
      id={id}
      aria-invalid={invalid || undefined}
      aria-describedby={describedBy(id, invalid)}
      className={cn(control, icon && 'pl-11', className)}
      {...rest}
    />
  );
  if (!icon) return input;
  return (
    <div className="relative">
      <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-lg text-subtle">
        <Icon name={icon} />
      </span>
      {input}
    </div>
  );
}

type TextareaProps = TextareaHTMLAttributes<HTMLTextAreaElement> & {
  invalid?: boolean;
  ref?: Ref<HTMLTextAreaElement>;
};

export function Textarea({ invalid, className, id, ...rest }: TextareaProps) {
  return (
    <textarea
      id={id}
      aria-invalid={invalid || undefined}
      aria-describedby={describedBy(id, invalid)}
      className={cn(control, 'min-h-28 py-3 leading-relaxed', className)}
      {...rest}
    />
  );
}

type SelectProps = SelectHTMLAttributes<HTMLSelectElement> & { invalid?: boolean };

/** Native select: the phone's own picker is the best mobile UI. */
export function Select({ invalid, className, id, children, ...rest }: SelectProps) {
  return (
    <div className="relative">
      <select
        id={id}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy(id, invalid)}
        className={cn(control, 'appearance-none pr-10', className)}
        {...rest}
      >
        {children}
      </select>
      <span className="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2 rotate-90 text-muted">
        <Icon name="chevR" />
      </span>
    </div>
  );
}
