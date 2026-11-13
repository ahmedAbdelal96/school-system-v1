'use client';

import React from 'react';
import { useLocale } from 'next-intl';
import { PartnerOfferStatus } from '../types/partner-management';

interface OfferStatusBadgeProps {
  status: PartnerOfferStatus | string;
  className?: string;
}

export function OfferStatusBadge({ status, className = '' }: OfferStatusBadgeProps) {
  const locale = useLocale();
  const isAr = locale === 'ar';

  const config: Record<string, { labelAr: string; labelEn: string; styles: string }> = {
    DRAFT: {
      labelAr: 'مسودة (Draft)',
      labelEn: 'Draft',
      styles: 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300 border-gray-200',
    },
    PENDING_APPROVAL: {
      labelAr: 'بانتظار الاعتماد',
      labelEn: 'Pending Approval',
      styles: 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400 border-amber-200',
    },
    APPROVED: {
      labelAr: 'معتمد (جاهز للتفعيل)',
      labelEn: 'Approved',
      styles: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-400 border-indigo-200',
    },
    ACTIVE: {
      labelAr: 'نشط ومُتاح',
      labelEn: 'Active',
      styles: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 border-emerald-200',
    },
    SUSPENDED: {
      labelAr: 'موقوف موقتاً',
      labelEn: 'Suspended',
      styles: 'bg-orange-50 text-orange-700 dark:bg-orange-950/40 dark:text-orange-400 border-orange-200',
    },
    EXPIRED: {
      labelAr: 'منتهي الصلاحية',
      labelEn: 'Expired',
      styles: 'bg-gray-200 text-gray-700 dark:bg-gray-700 dark:text-gray-300 border-gray-300',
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

export default OfferStatusBadge;
