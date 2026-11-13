'use client';

import React, { ButtonHTMLAttributes, ReactNode } from 'react';

type ActionTone = 'default' | 'danger' | 'success' | 'warning';

interface DataTableActionButtonProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  icon: ReactNode;
  label: string;
  tone?: ActionTone;
}

/**
 * Unified action button for DataTable cells.
 * Keeps action affordances consistent across all list screens.
 */
export function DataTableActionButton({
  icon,
  label,
  tone = 'default',
  className = '',
  type = 'button',
  ...rest
}: DataTableActionButtonProps) {
  const baseClassName =
    'inline-flex h-8 w-8 min-w-8 items-center justify-center rounded-lg border border-border-light bg-surface-secondary p-0 transition-colors duration-150 hover:border-border-strong hover:bg-surface-tertiary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus/30 disabled:cursor-not-allowed disabled:opacity-50 [&_svg]:h-4 [&_svg]:w-4 [&_svg]:shrink-0 [&_svg]:text-current';

  const toneClassName =
    tone === 'danger'
      ? 'text-error-500 hover:border-error-500/40 hover:bg-error-500/10 hover:text-error-500'
      : tone === 'success'
        ? 'text-success-500 hover:border-success-500/40 hover:bg-success-500/12 hover:text-success-500'
        : tone === 'warning'
          ? 'text-warning-500 hover:border-warning-500/40 hover:bg-warning-500/12 hover:text-warning-500'
          : 'text-text-primary hover:text-text-primary';

  return (
    <button
      type={type}
      title={label}
      aria-label={label}
      data-dt-action="true"
      data-dt-tone={tone}
      className={`${baseClassName} ${toneClassName} ${className}`.trim()}
      {...rest}
    >
      {icon}
    </button>
  );
}

export default DataTableActionButton;
