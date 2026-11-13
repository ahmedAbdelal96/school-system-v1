'use client';

import React from 'react';
import { useLocale } from 'next-intl';
import { ComplaintCategory } from '../types/complaints';
import { Tag } from 'lucide-react';

interface ComplaintCategoryBadgeProps {
  category?: ComplaintCategory | null;
  className?: string;
}

export function ComplaintCategoryBadge({ category, className = '' }: ComplaintCategoryBadgeProps) {
  const locale = useLocale();
  const isAr = locale === 'ar';

  if (!category) return null;

  const label = isAr && category.nameAr ? category.nameAr : category.name;

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-surface-tertiary text-text-secondary border border-border-light ${className}`}
    >
      <Tag className="h-3 w-3 shrink-0 text-text-secondary" />
      <span>{label}</span>
    </span>
  );
}

export default ComplaintCategoryBadge;
