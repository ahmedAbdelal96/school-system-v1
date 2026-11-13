'use client';

import React from 'react';
import { Clock, CheckCircle2 } from 'lucide-react';

interface PlacementStatusBadgeProps {
  status: 'pending' | 'assigned' | string;
  className?: string;
  labels?: {
    pending?: string;
    assigned?: string;
  };
}

export function PlacementStatusBadge({
  status,
  className = '',
  labels = {},
}: PlacementStatusBadgeProps) {
  const { pending = 'Pending Placement', assigned = 'Class Assigned' } = labels;

  const isPending = status === 'pending';

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
        isPending
          ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400 border border-amber-200 dark:border-amber-900/40'
          : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-900/40'
      } ${className}`}
    >
      {isPending ? (
        <Clock className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
      ) : (
        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
      )}
      <span>{isPending ? pending : assigned}</span>
    </span>
  );
}

export default PlacementStatusBadge;
