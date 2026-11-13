'use client';

import React from 'react';
import { Users, CheckCircle } from 'lucide-react';
import { PlacementClass } from '@/lib/api/student-placement';

interface ClassCapacityCardProps {
  cls: PlacementClass;
  isSelected?: boolean;
  onSelect?: () => void;
  labels?: {
    occupied?: string;
    seatsLeft?: string;
    full?: string;
    unlimited?: string;
  };
}

export function ClassCapacityCard({
  cls,
  isSelected = false,
  onSelect,
  labels = {},
}: ClassCapacityCardProps) {
  const {
    occupied = 'Occupied',
    seatsLeft = 'remaining',
    full = 'Full',
    unlimited = 'Unlimited capacity',
  } = labels;

  const max = cls.maxStudents;
  const count = cls.occupancy;
  const remaining = cls.remainingSeats;

  const isFull = max !== null && remaining !== null && remaining <= 0;
  const isNearlyFull = max !== null && remaining !== null && remaining > 0 && remaining <= 3;
  const percent = max ? Math.min(Math.round((count / max) * 100), 100) : 0;

  return (
    <div
      onClick={onSelect}
      className={`rounded-xl border p-4 transition-all ${
        onSelect ? 'cursor-pointer' : ''
      } ${
        isSelected
          ? 'border-primary bg-primary/5 ring-2 ring-primary/20 shadow-theme-xs'
          : 'border-border-strong bg-surface-primary hover:border-border-light'
      }`}
    >
      <div className="flex items-center justify-between gap-2 mb-2">
        <div className="flex items-center gap-2">
          <span className="font-bold text-sm text-text-primary">{cls.name}</span>
          {isSelected && <CheckCircle className="h-4 w-4 text-primary shrink-0" />}
        </div>
        <span
          className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ${
            max === null
              ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-400'
              : isFull
              ? 'bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-400'
              : isNearlyFull
              ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400'
              : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400'
          }`}
        >
          {max === null
            ? unlimited
            : isFull
            ? full
            : `${remaining} ${seatsLeft}`}
        </span>
      </div>

      <div className="flex items-center justify-between text-xs text-text-secondary mb-2">
        <div className="flex items-center gap-1.5">
          <Users className="h-3.5 w-3.5 text-text-secondary" />
          <span>
            {occupied}: <strong className="text-text-primary">{count}</strong>
            {max ? ` / ${max}` : ''}
          </span>
        </div>
        {max && <span className="font-semibold text-text-primary">{percent}%</span>}
      </div>

      {max !== null && (
        <div className="h-2 w-full rounded-full bg-surface-tertiary overflow-hidden border border-border-light">
          <div
            className={`h-full rounded-full transition-all duration-300 ${
              isFull
                ? 'bg-red-500'
                : isNearlyFull
                ? 'bg-amber-500'
                : 'bg-emerald-500'
            }`}
            style={{ width: `${percent}%` }}
          />
        </div>
      )}
    </div>
  );
}

export default ClassCapacityCard;
