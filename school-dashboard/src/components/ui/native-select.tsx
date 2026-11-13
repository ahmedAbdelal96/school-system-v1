'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';

export type NativeSelectProps = React.SelectHTMLAttributes<HTMLSelectElement>;

export const NativeSelect = React.forwardRef<HTMLSelectElement, NativeSelectProps>(
  ({ className, children, ...props }, ref) => (
    <select
      ref={ref}
      className={cn(
        'h-11 w-full rounded-xl border border-border-strong bg-surface-primary px-4 py-2.5 text-sm text-text-primary shadow-theme-xs',
        'placeholder:text-text-secondary transition-colors hover:border-primary/45',
        'focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary',
        'disabled:cursor-not-allowed disabled:opacity-60 disabled:bg-surface-tertiary',
        className,
      )}
      {...props}
    >
      {children}
    </select>
  ),
);

NativeSelect.displayName = 'NativeSelect';

export default NativeSelect;
