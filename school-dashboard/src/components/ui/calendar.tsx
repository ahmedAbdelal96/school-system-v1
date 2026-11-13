'use client';

import * as React from 'react';
import { format } from 'date-fns';

interface CalendarProps {
  selected?: Date;
  onSelect?: (date?: Date) => void;
  className?: string;
}

export function Calendar({ selected, onSelect, className }: CalendarProps) {
  return (
    <div className={className}>
      <input
        type="date"
        value={selected ? format(selected, 'yyyy-MM-dd') : ''}
        onChange={(event) =>
          onSelect?.(event.target.value ? new Date(event.target.value) : undefined)
        }
        className="h-10 w-full rounded-md border border-gray-300 bg-transparent px-3 py-2 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
      />
    </div>
  );
}
