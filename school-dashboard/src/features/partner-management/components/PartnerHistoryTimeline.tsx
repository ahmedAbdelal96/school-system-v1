'use client';

import React from 'react';
import { useLocale } from 'next-intl';
import { Clock, User, CheckCircle2, AlertCircle, FileText, Activity } from 'lucide-react';
import { usePartnerHistory } from '../hooks/use-partner-management';

interface PartnerHistoryTimelineProps {
  partnerId: string;
}

export function PartnerHistoryTimeline({ partnerId }: PartnerHistoryTimelineProps) {
  const locale = useLocale();
  const isAr = locale === 'ar';

  const { data: history = [], isLoading, isError, error } = usePartnerHistory(partnerId);

  if (isLoading) {
    return (
      <div className="p-8 text-center text-xs text-text-secondary space-y-2">
        <div className="h-5 w-32 bg-surface-tertiary rounded animate-pulse mx-auto" />
        <p>{isAr ? 'جاري تحميل سجل النشاط والتاريخ…' : 'Loading history timeline…'}</p>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="p-8 text-center text-xs text-red-600">
        <p>{(error as any)?.response?.data?.message || (isAr ? 'حدث خطأ أثناء تحميل سجل التغييرات' : 'Error loading history')}</p>
      </div>
    );
  }

  if (history.length === 0) {
    return (
      <div className="p-8 text-center text-xs text-text-secondary space-y-2">
        <Clock className="h-8 w-8 text-text-secondary mx-auto opacity-40" />
        <p className="font-bold text-text-primary">{isAr ? 'لا توجد أحداث سابقة مسجلة لهذا الشريك' : 'No history events recorded yet'}</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <h3 className="text-sm font-bold text-text-primary border-b border-border-light pb-3">
        {isAr ? 'سجل العمليات وتغيرات حالة الشريك (Business Timeline)' : 'Business History Timeline'}
      </h3>

      <div className="relative border-s border-border-strong ms-3 space-y-6">
        {history.map((item) => (
          <div key={item.id} className="mb-6 ms-6">
            <span className="absolute -left-3.5 flex h-7 w-7 items-center justify-center rounded-full bg-primary/10 text-primary ring-8 ring-surface-primary dark:bg-primary/20">
              <Activity className="h-3.5 w-3.5" />
            </span>
            <div className="rounded-2xl border border-border-light bg-surface-primary p-4 shadow-theme-xs space-y-2 text-xs">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <span className="font-bold text-text-primary text-xs uppercase tracking-wider">
                  {item.eventType}
                </span>
                <span className="text-[11px] text-text-secondary">
                  {new Date(item.createdAt).toLocaleString(isAr ? 'ar-EG' : 'en-US')}
                </span>
              </div>

              <p className="text-text-primary leading-relaxed">{item.summary}</p>

              {item.performer && (
                <p className="text-[11px] text-text-secondary flex items-center gap-1 pt-1">
                  <User className="h-3 w-3" />
                  <span>
                    {isAr
                      ? `بواسطة: ${item.performer.nameAr || item.performer.fullName}`
                      : `By: ${item.performer.fullName}`}
                  </span>
                </p>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default PartnerHistoryTimeline;
