'use client';

import React from 'react';
import { ArrowRight, UserCheck, RefreshCw, LogOut, Calendar, User, FileText } from 'lucide-react';
import { StudentPlacementHistoryItem } from '@/lib/api/student-placement';

interface MovementHistoryTimelineProps {
  history: StudentPlacementHistoryItem[];
  isLoading?: boolean;
  labels?: {
    assign?: string;
    move?: string;
    remove?: string;
    unplaced?: string;
    noHistory?: string;
    by?: string;
    reason?: string;
    effectiveDate?: string;
  };
}

export function MovementHistoryTimeline({
  history,
  isLoading = false,
  labels = {},
}: MovementHistoryTimelineProps) {
  const {
    assign = 'Assigned to Class',
    move = 'Moved Class',
    remove = 'Removed from Class (Returned to Pending)',
    unplaced = 'Unplaced',
    noHistory = 'No placement movement history recorded yet.',
    by = 'By',
    reason = 'Reason',
    effectiveDate = 'Effective Date',
  } = labels;

  if (isLoading) {
    return (
      <div className="space-y-3 p-4">
        <div className="h-12 bg-surface-tertiary rounded-xl animate-pulse" />
        <div className="h-12 bg-surface-tertiary rounded-xl animate-pulse" />
      </div>
    );
  }

  if (!history || history.length === 0) {
    return (
      <div className="p-6 text-center text-xs text-text-secondary rounded-xl border border-dashed border-border-strong bg-surface-primary">
        {noHistory}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {history.map((item) => {
        const isAssign = item.action === 'assign';
        const isMove = item.action === 'move';
        const isRemove = item.action === 'remove';

        return (
          <div
            key={item.id}
            className="rounded-xl border border-border-strong bg-surface-primary p-4 text-xs space-y-2 shadow-theme-xs"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-light pb-2">
              <div className="flex items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-bold ${
                    isAssign
                      ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400'
                      : isMove
                      ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-400'
                      : 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400'
                  }`}
                >
                  {isAssign && <UserCheck className="h-3.5 w-3.5" />}
                  {isMove && <RefreshCw className="h-3.5 w-3.5" />}
                  {isRemove && <LogOut className="h-3.5 w-3.5" />}
                  <span>{isAssign ? assign : isMove ? move : remove}</span>
                </span>
              </div>

              <div className="flex items-center gap-1.5 text-text-secondary">
                <Calendar className="h-3.5 w-3.5" />
                <span>
                  {effectiveDate}:{' '}
                  <strong className="text-text-primary">
                    {new Date(item.effectiveDate).toLocaleDateString()}
                  </strong>
                </span>
              </div>
            </div>

            {/* Before / After Class Comparison */}
            <div className="flex items-center gap-2 font-medium text-text-primary pt-1">
              <span className="rounded bg-surface-tertiary px-2 py-1 text-text-secondary">
                {item.previousClasses?.name || unplaced}
              </span>
              <ArrowRight className="h-3.5 w-3.5 text-text-secondary rtl:rotate-180 shrink-0" />
              <span className="rounded bg-primary/10 px-2 py-1 text-primary font-bold">
                {item.newClasses?.name || unplaced}
              </span>
            </div>

            {/* Reason & Actor Footer */}
            <div className="grid gap-1 pt-1 text-text-secondary border-t border-border-light/60">
              {item.reason && (
                <div className="flex items-start gap-1.5">
                  <FileText className="h-3.5 w-3.5 shrink-0 mt-0.5 text-text-secondary" />
                  <span>
                    {reason}: <em className="text-text-primary not-italic">{item.reason}</em>
                  </span>
                </div>
              )}
              {item.actors?.fullName && (
                <div className="flex items-center gap-1.5">
                  <User className="h-3.5 w-3.5 shrink-0 text-text-secondary" />
                  <span>
                    {by}: <strong className="text-text-primary">{item.actors.fullName}</strong>
                  </span>
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

export default MovementHistoryTimeline;
