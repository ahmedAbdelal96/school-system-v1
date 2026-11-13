'use client';

import React from 'react';
import { useLocale } from 'next-intl';
import { ComplaintStatus } from '../types/complaints';
import { Clock, AlertCircle, CheckCircle2, XCircle } from 'lucide-react';

interface ComplaintStatusBadgeProps {
  status: ComplaintStatus;
  className?: string;
  showIcon?: boolean;
}

export function ComplaintStatusBadge({
  status,
  className = '',
  showIcon = true,
}: ComplaintStatusBadgeProps) {
  const locale = useLocale();
  const isAr = locale === 'ar';

  const config: Record<
    ComplaintStatus,
    { labelAr: string; labelEn: string; styles: string; icon: React.ReactNode }
  > = {
    SUBMITTED: {
      labelAr: 'مُقدمة',
      labelEn: 'Submitted',
      styles: 'bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-400 border-blue-200/80',
      icon: <Clock className="h-3.5 w-3.5 shrink-0" />,
    },
    UNDER_REVIEW: {
      labelAr: 'قيد المراجعة',
      labelEn: 'Under Review',
      styles: 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400 border-amber-200/80',
      icon: <AlertCircle className="h-3.5 w-3.5 shrink-0" />,
    },
    RESOLVED: {
      labelAr: 'تم الحل',
      labelEn: 'Resolved',
      styles: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 border-emerald-200/80',
      icon: <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />,
    },
    REJECTED: {
      labelAr: 'مرفوضة',
      labelEn: 'Rejected',
      styles: 'bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-400 border-red-200/80',
      icon: <XCircle className="h-3.5 w-3.5 shrink-0" />,
    },
  };

  const item = config[status] || config.SUBMITTED;

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold border ${item.styles} ${className}`}
    >
      {showIcon && item.icon}
      <span>{isAr ? item.labelAr : item.labelEn}</span>
    </span>
  );
}

export default ComplaintStatusBadge;
