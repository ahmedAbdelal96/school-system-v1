'use client';

import React from 'react';
import {
  Clock,
  Award,
  Receipt,
  HeartPulse,
  MessageSquare,
  UserPlus,
  Calendar,
  Filter,
  CheckCircle2,
} from 'lucide-react';

export interface TimelineCategory {
  key: string;
  label: string;
  icon?: React.ReactNode;
}

export interface TimelineEventItem {
  id: string;
  title: string;
  description?: string;
  category: string;
  timestamp: string;
  actorName?: string;
  icon?: React.ReactNode;
  severity?: 'DEFAULT' | 'SUCCESS' | 'WARNING' | 'DANGER' | 'INFO' | string;
  metadata?: Record<string, any>;
}

export interface ActivityTimelineProps {
  title?: string;
  subtitle?: string;
  events: TimelineEventItem[];
  categories?: TimelineCategory[];
  selectedCategory?: string;
  onSelectCategory?: (category: string) => void;
  isLoading?: boolean;
  emptyMessage?: string;
  className?: string;
}

export function ActivityTimeline({
  title,
  subtitle,
  events = [],
  categories = [],
  selectedCategory = 'ALL',
  onSelectCategory,
  isLoading,
  emptyMessage = 'No activity recorded for this period',
  className = '',
}: ActivityTimelineProps) {
  if (isLoading) {
    return (
      <div
        className={`rounded-2xl border border-border-light bg-surface-elevated p-5 sm:p-6 shadow-theme-xs animate-pulse space-y-4 ${className}`}
      >
        <div className="h-5 w-48 bg-surface-tertiary rounded" />
        <div className="flex gap-2">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-8 w-24 bg-surface-tertiary rounded-xl" />
          ))}
        </div>
        <div className="space-y-4 pt-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-16 bg-surface-tertiary rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  const getCategoryIcon = (category: string) => {
    switch (category?.toUpperCase()) {
      case 'ACADEMIC':
        return <Award className="h-4 w-4 text-blue-600 dark:text-blue-400" />;
      case 'ATTENDANCE':
        return <Clock className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />;
      case 'FINANCE':
        return <Receipt className="h-4 w-4 text-amber-600 dark:text-amber-400" />;
      case 'HEALTH':
        return <HeartPulse className="h-4 w-4 text-rose-600 dark:text-rose-400" />;
      case 'BEHAVIOR':
        return <MessageSquare className="h-4 w-4 text-purple-600 dark:text-purple-400" />;
      case 'ADMINISTRATIVE':
      default:
        return <UserPlus className="h-4 w-4 text-brand-600 dark:text-brand-400" />;
    }
  };

  const getBadgeStyle = (category: string) => {
    switch (category?.toUpperCase()) {
      case 'ACADEMIC':
        return 'bg-blue-500/10 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-900/40';
      case 'ATTENDANCE':
        return 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-900/40';
      case 'FINANCE':
        return 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-900/40';
      case 'HEALTH':
        return 'bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-900/40';
      case 'BEHAVIOR':
        return 'bg-purple-500/10 text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-900/40';
      default:
        return 'bg-surface-tertiary text-text-secondary border-border-light';
    }
  };

  return (
    <div
      className={`rounded-2xl border border-border-light bg-surface-elevated p-5 sm:p-6 shadow-theme-xs space-y-6 ${className}`}
    >
      {/* Header & Filter Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border-light pb-4">
        {(title || subtitle) && (
          <div>
            {title && (
              <h3 className="text-sm sm:text-base font-bold text-text-primary">
                {title}
              </h3>
            )}
            {subtitle && (
              <p className="text-theme-xs text-text-muted mt-0.5">{subtitle}</p>
            )}
          </div>
        )}

        {/* Category Pills */}
        {categories.length > 0 && onSelectCategory && (
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 max-w-full">
            {categories.map((cat) => {
              const isSelected = selectedCategory === cat.key;
              return (
                <button
                  key={cat.key}
                  type="button"
                  onClick={() => onSelectCategory(cat.key)}
                  className={`px-3 py-1 rounded-xl text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-brand-500 text-white shadow-theme-xs'
                      : 'bg-surface-secondary text-text-muted hover:text-text-primary border border-border-light'
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Timeline Stream */}
      {events.length === 0 ? (
        <div className="py-12 text-center text-xs text-text-muted bg-surface-secondary/40 rounded-xl border border-dashed border-border-light">
          <Calendar className="h-6 w-6 mx-auto text-text-muted/60 mb-2" />
          <p>{emptyMessage}</p>
        </div>
      ) : (
        <div className="relative pl-6 rtl:pl-0 rtl:pr-6 border-l rtl:border-l-0 rtl:border-r border-border-light space-y-6">
          {events.map((evt) => (
            <div key={evt.id} className="relative group">
              {/* Dot Icon Anchor */}
              <div className="absolute -left-[35px] rtl:-left-auto rtl:-right-[35px] top-1 p-1.5 rounded-full bg-surface-elevated border border-border-light shadow-theme-xs transition-transform group-hover:scale-110">
                {evt.icon || getCategoryIcon(evt.category)}
              </div>

              {/* Event Content Box */}
              <div className="p-3.5 sm:p-4 rounded-xl bg-surface-secondary/60 border border-border-light hover:bg-surface-secondary transition-colors space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-text-primary">
                      {evt.title}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${getBadgeStyle(
                        evt.category
                      )}`}
                    >
                      {evt.category}
                    </span>
                  </div>
                  <span className="text-[11px] text-text-muted font-medium">
                    {evt.timestamp}
                  </span>
                </div>

                {evt.description && (
                  <p className="text-theme-xs text-text-secondary leading-relaxed">
                    {evt.description}
                  </p>
                )}

                {evt.actorName && (
                  <p className="text-[11px] text-text-muted font-medium pt-1">
                    Recorded by: <span className="text-text-primary font-semibold">{evt.actorName}</span>
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default ActivityTimeline;
