'use client';

import React from 'react';
import { Link } from '@/i18n/navigation';
import { ChevronRight, Sparkles, AlertCircle } from 'lucide-react';

export interface DistributionSegment {
  label: string;
  count: number;
  color: string;
  textColor?: string;
  badgeBg?: string;
}

export interface RankingItem {
  id: string;
  title: string;
  subtitle?: string;
  score: number;
  maxScore?: number;
  count?: number;
  colorClass?: string;
}

export interface AgingBucketItem {
  label: string;
  amount: number;
  currency?: string;
  colorClass?: string;
  badgeBg?: string;
}

export interface IntelligenceCardProps {
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
  iconBg?: string;
  iconColor?: string;
  actionHref?: string;
  actionLabel?: string;
  children?: React.ReactNode;
  footer?: React.ReactNode;
  isLoading?: boolean;
  isMasked?: boolean;
  maskedNotice?: string;
  className?: string;
}

export function IntelligenceCard({
  title,
  subtitle,
  icon,
  iconBg = 'bg-brand-500/10',
  iconColor = 'text-brand-600 dark:text-brand-400',
  actionHref,
  actionLabel,
  children,
  footer,
  isLoading,
  isMasked,
  maskedNotice = 'Masked for role',
  className = '',
}: IntelligenceCardProps) {
  if (isLoading) {
    return (
      <div
        className={`rounded-2xl border border-border-light bg-surface-elevated p-5 shadow-theme-xs animate-pulse space-y-4 ${className}`}
      >
        <div className="h-5 w-48 bg-surface-tertiary rounded" />
        <div className="h-28 bg-surface-tertiary rounded-xl" />
        <div className="h-20 bg-surface-tertiary rounded-xl" />
      </div>
    );
  }

  if (isMasked) {
    return (
      <div
        className={`rounded-2xl border border-border-light bg-surface-elevated p-6 shadow-theme-xs space-y-4 ${className}`}
      >
        <div className="flex items-center gap-2.5 border-b border-border-light pb-3">
          {icon ? (
            <div className={`p-2 rounded-xl shrink-0 ${iconBg} ${iconColor}`}>
              {icon}
            </div>
          ) : (
            <div className={`p-2 rounded-xl shrink-0 ${iconBg} ${iconColor}`}>
              <Sparkles className="h-4 w-4" />
            </div>
          )}
          <h3 className="text-sm font-bold text-text-primary">{title}</h3>
        </div>
        <div className="py-8 text-center text-xs text-text-muted">
          <p>{maskedNotice}</p>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`rounded-2xl border border-border-light bg-surface-elevated p-5 sm:p-6 shadow-theme-xs space-y-5 flex flex-col justify-between ${className}`}
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-border-light pb-3">
        <div className="flex items-center gap-2.5 min-w-0 pr-2 rtl:pr-0 rtl:pl-2">
          {icon ? (
            <div className={`p-2 rounded-xl shrink-0 ${iconBg} ${iconColor}`}>
              {icon}
            </div>
          ) : (
            <div className={`p-2 rounded-xl shrink-0 ${iconBg} ${iconColor}`}>
              <Sparkles className="h-4 w-4" />
            </div>
          )}
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-text-primary truncate">
              {title}
            </h3>
            {subtitle && (
              <p className="text-theme-xs text-text-muted truncate mt-0.5">
                {subtitle}
              </p>
            )}
          </div>
        </div>

        {actionHref && (
          <Link
            href={actionHref}
            className="text-xs text-primary font-bold hover:underline flex items-center gap-1 shrink-0"
          >
            {actionLabel && <span>{actionLabel}</span>}
            <ChevronRight className="h-3 w-3 rtl:rotate-180" />
          </Link>
        )}
      </div>

      {/* Main Content Area */}
      <div className="space-y-4">{children}</div>

      {/* Optional Footer */}
      {footer && (
        <div className="pt-3 border-t border-border-light text-theme-xs text-text-muted">
          {footer}
        </div>
      )}
    </div>
  );
}

// ============================================
// SUB-COMPONENTS & HELPERS
// ============================================

export function DistributionBar({
  segments,
  totalLabel = 'Total',
}: {
  segments: DistributionSegment[];
  totalLabel?: string;
}) {
  const total = segments.reduce((acc, curr) => acc + curr.count, 0);

  return (
    <div className="space-y-3">
      {/* Multi-segment Progress Bar */}
      <div className="h-3 w-full rounded-full bg-surface-secondary overflow-hidden flex">
        {total > 0 ? (
          segments.map((seg, idx) => {
            const widthPct = (seg.count / total) * 100;
            if (widthPct === 0) return null;
            return (
              <div
                key={idx}
                className={`${seg.color} h-full transition-all duration-500`}
                style={{ width: `${widthPct}%` }}
                title={`${seg.label}: ${seg.count} (${widthPct.toFixed(1)}%)`}
              />
            );
          })
        ) : (
          <div className="h-full w-full bg-surface-tertiary" />
        )}
      </div>

      {/* Distribution Pills */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
        {segments.map((seg, idx) => {
          const pct = total > 0 ? ((seg.count / total) * 100).toFixed(0) : '0';
          return (
            <div
              key={idx}
              className="p-2 rounded-xl bg-surface-secondary border border-border-light flex flex-col justify-between"
            >
              <span className="text-[11px] text-text-muted truncate">
                {seg.label}
              </span>
              <div className="flex items-baseline justify-between mt-1">
                <span className="text-sm font-extrabold text-text-primary">
                  {seg.count}
                </span>
                <span
                  className={`text-[11px] font-bold ${
                    seg.textColor || 'text-text-secondary'
                  }`}
                >
                  {pct}%
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function RankingList({
  items,
  emptyMessage = 'No ranking data recorded',
}: {
  items: RankingItem[];
  emptyMessage?: string;
}) {
  if (items.length === 0) {
    return (
      <div className="py-6 text-center text-xs text-text-muted bg-surface-secondary/50 rounded-xl border border-dashed border-border-light">
        {emptyMessage}
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      {items.map((item) => {
        const maxScore = item.maxScore || 100;
        const scorePct = Math.min(100, Math.max(0, (item.score / maxScore) * 100));
        const colorClass =
          item.colorClass ||
          (scorePct >= 85
            ? 'bg-emerald-500'
            : scorePct >= 70
            ? 'bg-brand-500'
            : scorePct >= 60
            ? 'bg-amber-500'
            : 'bg-rose-500');

        return (
          <div
            key={item.id}
            className="flex items-center gap-3 p-2.5 rounded-xl bg-surface-secondary/60 hover:bg-surface-secondary transition-colors"
          >
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="font-bold text-text-primary truncate">
                  {item.title}
                </span>
                <div className="flex items-center gap-2 shrink-0">
                  {item.count !== undefined && (
                    <span className="text-[11px] text-text-muted">
                      ({item.count})
                    </span>
                  )}
                  <span className="font-extrabold text-text-primary">
                    {item.score.toFixed(1)}%
                  </span>
                </div>
              </div>
              <div className="h-1.5 w-full rounded-full bg-surface-tertiary overflow-hidden">
                <div
                  className={`h-full rounded-full ${colorClass} transition-all duration-500`}
                  style={{ width: `${scorePct}%` }}
                />
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function AgingBuckets({
  buckets,
}: {
  buckets: AgingBucketItem[];
}) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
      {buckets.map((b, idx) => (
        <div
          key={idx}
          className="p-3 rounded-xl bg-surface-secondary border border-border-light space-y-1"
        >
          <span className="text-[11px] text-text-muted font-medium truncate block">
            {b.label}
          </span>
          <p
            className={`text-sm font-extrabold ${
              b.colorClass || 'text-text-primary'
            }`}
          >
            {b.amount.toLocaleString()} {b.currency || 'SAR'}
          </p>
        </div>
      ))}
    </div>
  );
}

export default IntelligenceCard;
