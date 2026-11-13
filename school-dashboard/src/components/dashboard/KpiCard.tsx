'use client';

import React from 'react';
import { Link } from '@/i18n/navigation';
import { ChevronRight, TrendingUp, TrendingDown } from 'lucide-react';

export interface KpiDelta {
  value: string | number;
  isPositive?: boolean;
  label?: string;
  icon?: React.ReactNode;
}

export interface KpiCardProps {
  title: string;
  value: string | number;
  delta?: KpiDelta;
  icon?: React.ReactNode;
  iconBg?: string;
  iconColor?: string;
  footer?: React.ReactNode;
  linkHref?: string;
  linkLabel?: string;
  isLoading?: boolean;
  isMasked?: boolean;
  maskedNotice?: string;
  className?: string;
}

export function KpiCard({
  title,
  value,
  delta,
  icon,
  iconBg = 'bg-brand-500/10',
  iconColor = 'text-brand-600 dark:text-brand-400',
  footer,
  linkHref,
  linkLabel,
  isLoading,
  isMasked,
  maskedNotice = 'Masked for role',
  className = '',
}: KpiCardProps) {
  if (isLoading) {
    return (
      <div
        className={`h-44 rounded-2xl border border-border-light bg-surface-elevated animate-pulse p-5 space-y-3 shadow-theme-xs ${className}`}
      >
        <div className="flex items-center justify-between">
          <div className="h-4 w-28 bg-surface-tertiary rounded" />
          <div className="h-8 w-8 bg-surface-tertiary rounded-xl" />
        </div>
        <div className="h-8 w-24 bg-surface-tertiary rounded" />
        <div className="h-4 w-36 bg-surface-tertiary rounded" />
      </div>
    );
  }

  return (
    <div
      className={`rounded-2xl border border-border-light bg-surface-elevated p-5 shadow-theme-xs space-y-3 transition-all hover:shadow-theme-md hover:-translate-y-0.5 flex flex-col justify-between ${className}`}
    >
      {/* Header */}
      <div className="flex items-center justify-between">
        <span className="text-xs font-bold text-text-secondary truncate pr-2 rtl:pr-0 rtl:pl-2">
          {title}
        </span>
        {icon && (
          <div className={`p-2 rounded-xl shrink-0 ${iconBg} ${iconColor}`}>
            {icon}
          </div>
        )}
      </div>

      {/* Main Metric */}
      <div className="space-y-1">
        <h3 className="text-2xl sm:text-3xl font-extrabold text-text-primary tracking-tight">
          {isMasked ? '••••••' : typeof value === 'number' ? value.toLocaleString() : value}
        </h3>

        {/* Delta / Trend Indicator */}
        {delta && !isMasked && (
          <div
            className={`flex items-center gap-1.5 text-theme-xs font-semibold ${
              delta.isPositive
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {delta.icon ? (
              delta.icon
            ) : delta.isPositive ? (
              <TrendingUp className="h-3.5 w-3.5" />
            ) : (
              <TrendingDown className="h-3.5 w-3.5" />
            )}
            <span>
              {delta.value} {delta.label}
            </span>
          </div>
        )}

        {isMasked && (
          <p className="text-[11px] text-text-muted italic">{maskedNotice}</p>
        )}
      </div>

      {/* Footer / Action */}
      {(footer || linkHref) && (
        <div className="pt-2 border-t border-border-light flex items-center justify-between text-theme-xs text-text-muted">
          <div className="truncate pr-2 rtl:pr-0 rtl:pl-2">{footer}</div>
          {linkHref && !isMasked && (
            <Link
              href={linkHref}
              className="text-primary hover:underline font-bold flex items-center gap-0.5 shrink-0"
            >
              {linkLabel && <span>{linkLabel}</span>}
              <ChevronRight className="h-3 w-3 rtl:rotate-180" />
            </Link>
          )}
        </div>
      )}
    </div>
  );
}

export default KpiCard;
