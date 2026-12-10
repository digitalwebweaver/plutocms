import type { ButtonHTMLAttributes } from 'react';
import { cn } from '@/lib/cn';
import { Spinner } from './feedback';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'destructive' | 'light';
export type ButtonSize = 'sm' | 'md';

const variants: Record<ButtonVariant, string> = {
  primary: 'bg-grad text-white shadow-btn hover:shadow-brand',
  secondary:
    'bg-surface text-brand border-line-strong hover:border-brand-2 hover:text-brand-2 hover:shadow-sm',
  ghost: 'bg-transparent text-brand hover:bg-brand-soft',
  destructive: 'bg-danger text-white hover:bg-[color-mix(in_srgb,var(--color-danger),black_12%)]',
  light: 'bg-surface text-brand shadow-btn-light',
};

const sizes: Record<ButtonSize, string> = {
  sm: 'h-11 px-5 text-sm',
  md: 'h-12 px-6 text-[15px]',
};

/** Class string for links styled as buttons: <Link className={buttonClass('secondary')}> */
export function buttonClass(variant: ButtonVariant = 'primary', size: ButtonSize = 'md', block = false) {
  return cn(
    'inline-flex items-center justify-center gap-2.5 rounded-full border border-transparent font-bold whitespace-nowrap select-none',
    'transition-[transform,box-shadow,background-color,color,border-color] duration-200 ease-out',
    'active:scale-[.97] disabled:pointer-events-none disabled:opacity-50 aria-busy:pointer-events-none',
    variants[variant],
    sizes[size],
    block && 'w-full',
  );
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  block?: boolean;
  loading?: boolean;
};

export function Button({
  variant = 'primary',
  size = 'md',
  block,
  loading,
  className,
  children,
  type = 'button',
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      aria-busy={loading || undefined}
      className={cn(buttonClass(variant, size, block), className)}
      {...rest}
    >
      {loading && <Spinner />}
      {children}
    </button>
  );
}
