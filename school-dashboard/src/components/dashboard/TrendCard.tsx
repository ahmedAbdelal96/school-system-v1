'use client';

import React from 'react';
import { TrendingUp, AlertCircle } from 'lucide-react';

export interface TrendSeries {
  name: string;
  color?: string;
}

export interface TrendCardProps {
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
  iconBg?: string;
  iconColor?: string;
  actions?: React.ReactNode;
  children?: React.ReactNode;
  footer?: React.ReactNode;
  series?: TrendSeries[];
  isLoading?: boolean;
  isEmpty?: boolean;
  emptyMessage?: string;
  className?: string;
}

export function TrendCard({
  title,
  subtitle,
  icon,
  iconBg = 'bg-brand-500/10',
  iconColor = 'text-brand-600 dark:text-brand-400',
  actions,
  children,
  footer,
  series,
  isLoading,
  isEmpty,
  emptyMessage = 'No trend data available for the selected period',
  className = '',
}: TrendCardProps) {
  if (isLoading) {
    return (
      <div
        className={`rounded-2xl border border-border-light bg-surface-elevated p-5 shadow-theme-xs animate-pulse space-y-4 ${className}`}
      >
        <div className="flex items-center justify-between">
          <div className="h-5 w-48 bg-surface-tertiary rounded" />
          <div className="h-8 w-24 bg-surface-tertiary rounded-lg" />
        </div>
        <div className="h-56 bg-surface-tertiary rounded-xl" />
      </div>
    );
  }

  return (
    <div
      className={`rounded-2xl border border-border-light bg-surface-elevated p-5 sm:p-6 shadow-theme-xs space-y-5 flex flex-col justify-between ${className}`}
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border-light pb-3">
        <div className="flex items-center gap-2.5">
          {icon ? (
            <div className={`p-2 rounded-xl shrink-0 ${iconBg} ${iconColor}`}>
              {icon}
            </div>
          ) : (
            <div className={`p-2 rounded-xl shrink-0 ${iconBg} ${iconColor}`}>
              <TrendingUp className="h-4 w-4" />
            </div>
          )}
          <div>
            <h3 className="text-sm font-bold text-text-primary">{title}</h3>
            {subtitle && (
              <p className="text-theme-xs text-text-muted mt-0.5">{subtitle}</p>
            )}
          </div>
        </div>

        {/* Action Controls & Legend */}
        <div className="flex items-center gap-3">
          {series && series.length > 0 && (
            <div className="hidden sm:flex items-center gap-2 text-theme-xs">
              {series.slice(0, 3).map((s, idx) => (
                <div key={idx} className="flex items-center gap-1.5">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: s.color || '#465fff' }}
                  />
                  <span className="text-text-muted font-medium">{s.name}</span>
                </div>
              ))}
            </div>
          )}
          {actions}
        </div>
      </div>

      {/* Chart Canvas Area */}
      <div className="relative min-h-[220px] flex items-center justify-center">
        {isEmpty ? (
          <div className="flex flex-col items-center justify-center p-8 text-center text-xs text-text-muted space-y-2 bg-surface-secondary/40 rounded-xl border border-dashed border-border-light w-full">
            <AlertCircle className="h-6 w-6 text-text-muted/60" />
            <p>{emptyMessage}</p>
          </div>
        ) : (
          <div className="w-full h-full">{children}</div>
        )}
      </div>

      {/* Optional Footer */}
      {footer && (
        <div className="pt-3 border-t border-border-light text-theme-xs text-text-muted">
          {footer}
        </div>
      )}
    </div>
  );
}

export default TrendCard;
