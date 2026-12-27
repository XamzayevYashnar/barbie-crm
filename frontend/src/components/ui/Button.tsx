import { forwardRef, type ButtonHTMLAttributes } from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '../../lib/cn';

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  isLoading?: boolean;
  fullWidth?: boolean;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    'bg-soft-pink text-dark hover:bg-soft-pink-hover active:scale-[0.99] shadow-soft border border-transparent',
  secondary:
    'bg-light-pink text-dark hover:bg-soft-pink/70 active:scale-[0.99] border border-transparent',
  outline:
    'bg-surface text-dark border border-gray-border/50 hover:border-dark hover:bg-cream active:scale-[0.99]',
  ghost: 'bg-transparent text-dark hover:bg-light-pink/60 border border-transparent',
  danger:
    'bg-danger text-white hover:bg-danger/90 active:scale-[0.99] border border-transparent',
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'h-9 px-3.5 text-sm rounded-[10px] gap-1.5',
  md: 'h-11 px-5 text-sm rounded-[12px] gap-2',
  lg: 'h-12 px-6 text-base rounded-[12px] gap-2',
};

// eslint-disable-next-line react-refresh/only-export-components
export function buttonVariants({
  variant = 'primary',
  size = 'md',
  fullWidth = false,
  className,
}: {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
  className?: string;
} = {}): string {
  return cn(
    'inline-flex items-center justify-center font-medium transition-all duration-150 cursor-pointer',
    'disabled:opacity-55 disabled:cursor-not-allowed disabled:pointer-events-none',
    variantClasses[variant],
    sizeClasses[size],
    fullWidth && 'w-full',
    className,
  );
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant = 'primary',
      size = 'md',
      isLoading = false,
      fullWidth = false,
      disabled,
      type = 'button',
      children,
      ...props
    },
    ref,
  ) => {
    return (
      <button
        ref={ref}
        type={type}
        disabled={disabled || isLoading}
        className={buttonVariants({ variant, size, fullWidth, className })}
        {...props}
      >
        {isLoading && <Loader2 className="h-4 w-4 animate-spin shrink-0" aria-hidden="true" />}
        {children}
      </button>
    );
  },
);

Button.displayName = 'Button';
