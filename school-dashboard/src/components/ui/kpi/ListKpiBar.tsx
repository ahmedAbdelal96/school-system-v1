'use client';

import React from 'react';
import { KpiCard } from '@/components/dashboard/KpiCard';

export type KpiTone = 'default' | 'success' | 'warning' | 'destructive' | 'error' | 'info';

export interface ListKpiItem {
  key: string;
  label: string;
  value: number | string;
  tone?: KpiTone;
  hint?: string;
  icon?: React.ReactNode;
}

export interface ListKpiBarProps {
  items: ListKpiItem[];
  loading?: boolean;
}

const toneMap: Record<KpiTone, { iconBg: string; iconColor: string }> = {
  default: { iconBg: 'bg-brand-500/10', iconColor: 'text-brand-600 dark:text-brand-400' },
  success: { iconBg: 'bg-emerald-500/10', iconColor: 'text-emerald-600 dark:text-emerald-400' },
  warning: { iconBg: 'bg-amber-500/10', iconColor: 'text-amber-600 dark:text-amber-400' },
  destructive: { iconBg: 'bg-rose-500/10', iconColor: 'text-rose-600 dark:text-rose-400' },
  error: { iconBg: 'bg-rose-500/10', iconColor: 'text-rose-600 dark:text-rose-400' },
  info: { iconBg: 'bg-blue-500/10', iconColor: 'text-blue-600 dark:text-blue-400' },
};

export function ListKpiBar({ items, loading = false }: ListKpiBarProps) {
  if (loading) {
    return (
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <KpiCard key={i} title="" value="" isLoading />
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {items.map((item) => {
        const tone = toneMap[item.tone || 'default'];
        return (
          <KpiCard
            key={item.key}
            title={item.label}
            value={item.value}
            footer={item.hint ? <span>{item.hint}</span> : undefined}
            icon={item.icon}
            iconBg={tone.iconBg}
            iconColor={tone.iconColor}
          />
        );
      })}
    </div>
  );
}

export default ListKpiBar;
