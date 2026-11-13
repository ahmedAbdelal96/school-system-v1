'use client';

import React from 'react';
import { useLocale } from 'next-intl';
import { PartnerStatus } from '../types/partner-management';

interface PartnerStatusBadgeProps {
  status: PartnerStatus | string;
  className?: string;
}

export function PartnerStatusBadge({ status, className = '' }: PartnerStatusBadgeProps) {
  const locale = useLocale();
  const isAr = locale === 'ar';

  const config: Record<string, { labelAr: string; labelEn: string; styles: string }> = {
    PROSPECT: {
      labelAr: 'محتمل (Prospect)',
      labelEn: 'Prospect',
      styles: 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300 border-gray-200',
    },
    ONBOARDING: {
      labelAr: 'قيد الإعداد',
      labelEn: 'Onboarding',
      styles: 'bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-400 border-blue-200',
    },
    PENDING_APPROVAL: {
      labelAr: 'في انتظار الاعتماد',
      labelEn: 'Pending Approval',
      styles: 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400 border-amber-200',
    },
    SUBMITTED: {
      labelAr: 'تم التقديم',
      labelEn: 'Submitted',
      styles: 'bg-sky-50 text-sky-700 dark:bg-sky-950/40 dark:text-sky-400 border-sky-200',
    },
    APPROVED: {
      labelAr: 'معتمد',
      labelEn: 'Approved',
      styles: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-400 border-indigo-200',
    },
    ACTIVATED: {
      labelAr: 'مُفعل',
      labelEn: 'Active',
      styles: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 border-emerald-200',
    },
    ACTIVE: {
      labelAr: 'نشط',
      labelEn: 'Active',
      styles: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 border-emerald-200',
    },
    SUSPENDED: {
      labelAr: 'موقوف مؤقتاً',
      labelEn: 'Suspended',
      styles: 'bg-orange-50 text-orange-700 dark:bg-orange-950/40 dark:text-orange-400 border-orange-200',
    },
    CLOSING: {
      labelAr: 'قيد الإغلاق',
      labelEn: 'Closing',
      styles: 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-400 border-rose-200',
    },
    CLOSED: {
      labelAr: 'مغلق نهائياً',
      labelEn: 'Closed',
      styles: 'bg-gray-200 text-gray-800 dark:bg-gray-700 dark:text-gray-200 border-gray-300',
    },
    REJECTED: {
      labelAr: 'مرفوض',
      labelEn: 'Rejected',
      styles: 'bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-400 border-red-200',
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

export default PartnerStatusBadge;
