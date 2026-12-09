import type { ComponentProps } from 'react';
import Link from 'next/link';
import { cn } from '@/shared/lib/utils';

export const CONBLOCK =
  'border-ink cursor-pointer touch-manipulation border-2 shadow-[2px_2px_0_var(--ink)] transition-all hover:translate-x-0.5 hover:translate-y-0.5 hover:shadow-none active:translate-x-0.5 active:translate-y-0.5 active:shadow-none';

export const CONBLOCK_PRIMARY = cn(
  CONBLOCK,
  'bg-accent hover:bg-accent-pop cursor-pointer text-xs font-bold tracking-widest text-white uppercase dark:text-zinc-950 dark:hover:text-white'
);

export const CONBLOCK_SECONDARY = cn(
  CONBLOCK,
  'hover:border-accent-pop hover:text-accent-pop dark:hover:border-accent-pop dark:hover:text-accent-pop bg-white text-zinc-800 hover:bg-zinc-100 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800'
);

export const CONBLOCK_ACCENT = cn(
  CONBLOCK,
  'bg-accent-pop hover:brightness-110 cursor-pointer text-xs font-bold tracking-widest text-white uppercase'
);

export function tabButtonClasses(isActive: boolean, extra?: string) {
  return cn(
    CONBLOCK,
    'font-display inline-flex items-center justify-center font-bold tracking-wider uppercase transition-all select-none',
    isActive
      ? 'bg-accent hover:bg-accent-pop text-white shadow-[2px_2px_0_var(--ink)] dark:text-zinc-950 dark:hover:text-white'
      : 'hover:border-accent-pop hover:text-accent-pop dark:hover:border-accent-pop dark:hover:text-accent-pop bg-white text-zinc-800 hover:bg-zinc-100 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800',
    extra
  );
}

const BUTTON_SIZES = {
  sm: 'h-8 w-8',
  md: 'h-10 w-10',
  lg: 'h-12 w-12',
} as const;

export type ButtonSize = keyof typeof BUTTON_SIZES;

const ICON_BUTTON = cn(
  CONBLOCK,
  'hover:border-accent-pop hover:text-accent-pop dark:hover:border-accent-pop dark:hover:text-accent-pop inline-flex cursor-pointer items-center justify-center rounded-none text-zinc-900 dark:text-white'
);

export interface IconButtonProps extends ComponentProps<'button'> {
  size?: ButtonSize;
  ref?: React.Ref<HTMLButtonElement>;
}

export function iconButtonClasses(size: ButtonSize = 'md', extra?: string) {
  return cn(ICON_BUTTON, BUTTON_SIZES[size], extra);
}

export function IconButton({
  size = 'md',
  className,
  type = 'button',
  ref,
  ...props
}: IconButtonProps) {
  return <button ref={ref} type={type} className={iconButtonClasses(size, className)} {...props} />;
}

export type ButtonVariant = 'primary' | 'secondary' | 'accent' | 'danger' | 'ghost';
export type ButtonSizeVariant = 'sm' | 'md' | 'lg';

const BUTTON_VARIANT_MAP: Record<ButtonVariant, string> = {
  primary: 'bg-accent hover:bg-accent-pop text-white dark:text-zinc-950 dark:hover:text-white',
  secondary:
    'bg-white hover:bg-zinc-100 text-zinc-800 hover:border-accent-pop hover:text-accent-pop dark:bg-zinc-900 dark:text-zinc-100 dark:hover:border-accent-pop dark:hover:text-accent-pop dark:hover:bg-zinc-800',
  accent: 'bg-accent-pop hover:brightness-110 text-white',
  danger: 'bg-rose-600 hover:bg-rose-500 text-white',
  ghost:
    'bg-transparent shadow-none hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-900 dark:text-zinc-100',
};

const BUTTON_SIZE_MAP: Record<ButtonSizeVariant, string> = {
  sm: 'px-3 py-1.5 text-xs',
  md: 'px-5 py-2.5 text-xs',
  lg: 'px-6 py-3 text-sm',
};

export function buttonClasses({
  variant = 'secondary',
  size = 'md',
  fullWidth = false,
  className,
}: {
  variant?: ButtonVariant;
  size?: ButtonSizeVariant;
  fullWidth?: boolean;
  className?: string;
} = {}) {
  return cn(
    CONBLOCK,
    'inline-flex shrink-0 items-center justify-center gap-2 font-bold tracking-wider whitespace-nowrap uppercase',
    BUTTON_VARIANT_MAP[variant],
    BUTTON_SIZE_MAP[size],
    fullWidth && 'w-full',
    className
  );
}

export interface ButtonProps extends ComponentProps<'button'> {
  variant?: ButtonVariant;
  size?: ButtonSizeVariant;
  fullWidth?: boolean;
}

export function Button({
  variant = 'secondary',
  size = 'md',
  fullWidth = false,
  className,
  type = 'button',
  disabled,
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled}
      className={cn(
        buttonClasses({ variant, size, fullWidth, className }),
        disabled &&
          'cursor-not-allowed opacity-50 hover:translate-x-0 hover:translate-y-0 hover:shadow-[2px_2px_0_var(--ink)]'
      )}
      {...props}
    >
      {children}
    </button>
  );
}

export interface LinkButtonProps extends ComponentProps<typeof Link> {
  variant?: ButtonVariant;
  size?: ButtonSizeVariant;
  fullWidth?: boolean;
  disabled?: boolean;
}

export function LinkButton({
  variant = 'secondary',
  size = 'md',
  fullWidth = false,
  className,
  children,
  disabled,
  title,
  ...props
}: LinkButtonProps) {
  if (disabled) {
    return (
      <button
        type="button"
        disabled
        title={title}
        aria-disabled="true"
        className={cn(
          buttonClasses({ variant, size, fullWidth, className }),
          'cursor-not-allowed opacity-50 hover:translate-x-0 hover:translate-y-0 hover:shadow-[2px_2px_0_var(--ink)]'
        )}
      >
        {children}
      </button>
    );
  }
  return (
    <Link
      className={buttonClasses({ variant, size, fullWidth, className })}
      title={title}
      {...props}
    >
      {children}
    </Link>
  );
}
