'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  error?: boolean | string;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type = 'text', error = false, ...props }, ref) => (
    <input
      type={type}
      className={cn(
        'h-11 w-full rounded-xl border border-border-strong bg-surface-primary px-4 py-2.5 text-sm text-text-primary shadow-theme-xs',
        'placeholder:text-text-secondary transition-colors',
        'hover:border-primary/45',
        'focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20',
        Boolean(error) && 'border-error-500 hover:border-error-500 focus:border-error-500 focus:ring-error-500/20',
        'disabled:cursor-not-allowed disabled:opacity-60 disabled:bg-surface-tertiary',
        className,
      )}
      ref={ref}
      aria-invalid={Boolean(error) || undefined}
      {...props}
    />
  ),
);

Input.displayName = 'Input';

export default Input;
