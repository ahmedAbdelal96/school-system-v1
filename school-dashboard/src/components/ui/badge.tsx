import React from 'react';
import { cn } from '@/lib/utils';

type BadgeVariant =
  | 'default'
  | 'secondary'
  | 'destructive'
  | 'error'
  | 'info'
  | 'outline'
  | 'success'
  | 'warning'
  | 'light'
  | 'solid';

type BadgeColor = 'primary' | 'success' | 'error' | 'warning' | 'info' | 'light' | 'dark';

interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
  size?: 'sm' | 'md';
  color?: BadgeColor;
}

const variantClasses: Record<BadgeVariant, string> = {
  default: 'bg-primary text-white',
  secondary: 'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-100',
  destructive: 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300',
  error: 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300',
  info: 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300',
  outline: 'border border-gray-300 text-gray-700 dark:border-gray-700 dark:text-gray-200',
  success: 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300',
  warning: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300',
  light: 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-200',
  solid: 'bg-gray-700 text-white',
};

const colorClasses: Record<BadgeColor, string> = {
  primary: 'bg-primary/10 text-primary',
  success: 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300',
  error: 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300',
  warning: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300',
  info: 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300',
  light: 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-200',
  dark: 'bg-gray-700 text-white',
};

export function Badge({
  className,
  variant = 'default',
  size = 'md',
  color,
  children,
  ...props
}: BadgeProps) {
  const sizeClass = size === 'sm' ? 'text-xs px-2 py-0.5' : 'text-sm px-2.5 py-0.5';
  const visualClass = color ? colorClasses[color] : variantClasses[variant];

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full font-medium',
        sizeClass,
        visualClass,
        className,
      )}
      {...props}
    >
      {children}
    </span>
  );
}

export default Badge;
