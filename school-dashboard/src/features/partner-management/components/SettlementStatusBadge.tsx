'use client';

import React from 'react';
import { useLocale } from 'next-intl';
import { PartnerSettlementStatus } from '../types/partner-management';

interface SettlementStatusBadgeProps {
  status: PartnerSettlementStatus | string;
  className?: string;
}

export function SettlementStatusBadge({ status, className = '' }: SettlementStatusBadgeProps) {
  const locale = useLocale();
  const isAr = locale === 'ar';

  const config: Record<string, { labelAr: string; labelEn: string; styles: string }> = {
    OPEN: {
      labelAr: 'مفتوحة',
      labelEn: 'Open',
      styles: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border-slate-200',
    },
    CALCULATED: {
      labelAr: 'محسوبة (مسودة تسوية)',
      labelEn: 'Calculated',
      styles: 'bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-400 border-blue-200',
    },
    PENDING_APPROVAL: {
      labelAr: 'بانتظار اعتماد المالية',
      labelEn: 'Pending Approval',
      styles: 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400 border-amber-200',
    },
    APPROVED: {
      labelAr: 'معتمدة من المالية',
      labelEn: 'Approved',
      styles: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-400 border-indigo-200',
    },
    REJECTED: {
      labelAr: 'مرفوضة',
      labelEn: 'Rejected',
      styles: 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300 border-rose-200',
    },
    DISPUTED: {
      labelAr: 'محل نزاع',
      labelEn: 'Disputed',
      styles: 'bg-orange-50 text-orange-700 dark:bg-orange-950/40 dark:text-orange-300 border-orange-200',
    },
    PAID: {
      labelAr: 'تم السداد والصرف',
      labelEn: 'Paid',
      styles: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 border-emerald-200',
    },
    CANCELLED: {
      labelAr: 'ملغاة',
      labelEn: 'Cancelled',
      styles: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border-slate-200',
    },
    REVERSED: {
      labelAr: 'تم إلغاء / عكس التسوية',
      labelEn: 'Reversed',
      styles: 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-400 border-rose-200',
    },
  };

  const item = config[status] || {
    labelAr: status,
    labelEn: status,
    styles: 'bg-gray-100 text-gray-700 border-gray-200',
  };

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold border ${item.styles} ${className}`}
    >
      {isAr ? item.labelAr : item.labelEn}
    </span>
  );
}

export default SettlementStatusBadge;
