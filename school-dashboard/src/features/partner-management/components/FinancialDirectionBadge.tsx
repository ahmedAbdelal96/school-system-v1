'use client';

import React from 'react';
import { useLocale } from 'next-intl';
import { PartnerFinancialDirection } from '../types/partner-management';
import { ArrowUpRight, ArrowDownLeft, Minus } from 'lucide-react';

interface FinancialDirectionBadgeProps {
  direction: PartnerFinancialDirection | string;
  className?: string;
}

export function FinancialDirectionBadge({ direction, className = '' }: FinancialDirectionBadgeProps) {
  const locale = useLocale();
  const isAr = locale === 'ar';

  const config: Record<string, { labelAr: string; labelEn: string; styles: string; icon: React.ReactNode }> = {
    SCHOOL_TO_PARTNER: {
      labelAr: 'المدرسة تدفع للشريك',
      labelEn: 'School → Partner',
      styles: 'bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300 border-amber-200',
      icon: <ArrowUpRight className="h-3 w-3 shrink-0" />,
    },
    PARTNER_TO_SCHOOL: {
      labelAr: 'الشريك يدفع للمدرسة',
      labelEn: 'Partner → School',
      styles: 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300 border-emerald-200',
      icon: <ArrowDownLeft className="h-3 w-3 shrink-0" />,
    },
    NONE: {
      labelAr: 'بدون التزام مالي مباشر',
      labelEn: 'Non-Financial / Direct Benefit',
      styles: 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300 border-gray-200',
      icon: <Minus className="h-3 w-3 shrink-0" />,
    },
  };

  const item = config[direction] || {
    labelAr: direction,
    labelEn: direction,
    styles: 'bg-gray-100 text-gray-700 border-gray-200',
    icon: null,
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${item.styles} ${className}`}
    >
      {item.icon}
      <span>{isAr ? item.labelAr : item.labelEn}</span>
    </span>
  );
}

export default FinancialDirectionBadge;
