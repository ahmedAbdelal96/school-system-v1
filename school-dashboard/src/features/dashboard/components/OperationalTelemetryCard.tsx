'use client';

import React from 'react';
import { useTranslations, useLocale } from 'next-intl';
import {
  Building2,
  GraduationCap,
  CalendarCheck,
} from 'lucide-react';
import { IntelligenceCard } from '@/components/dashboard/IntelligenceCard';
import type { ExecutiveOperationalTelemetry } from '@/types/dashboard';

interface OperationalTelemetryCardProps {
  operations?: ExecutiveOperationalTelemetry;
  isLoading?: boolean;
}

export function OperationalTelemetryCard({
  operations,
  isLoading,
}: OperationalTelemetryCardProps) {
  const t = useTranslations('dashboard');
  const locale = useLocale();
  const isAr = locale === 'ar';

  if (isLoading || !operations) {
    return (
      <IntelligenceCard
        title={t('executive.operations.title')}
        subtitle={t('executive.operations.subtitle')}
        isLoading
      />
    );
  }

  const {
    totalClasses,
    averageClassSize,
    totalTeachers,
    studentTeacherRatio,
    upcomingCalendarEvents,
  } = operations;

  return (
    <IntelligenceCard
      title={t('executive.operations.title')}
      subtitle={t('executive.operations.subtitle')}
      icon={<Building2 className="h-4 w-4" />}
      iconBg="bg-blue-500/10"
      iconColor="text-blue-600 dark:text-blue-400"
      actionHref="/admin/classes"
      actionLabel={t('executive.actions.quickNav')}
    >
      {/* Telemetry Metrics Grid */}
      <div className="grid grid-cols-2 gap-3">
        <div className="p-3 rounded-xl bg-surface-secondary border border-border-light">
          <div className="flex items-center gap-1.5 text-theme-xs text-text-muted mb-1">
            <Building2 className="h-3.5 w-3.5 text-brand-600" />
            <span>{t('executive.operations.activeClasses')}</span>
          </div>
          <p className="text-xl font-extrabold text-text-primary">
            {totalClasses.toLocaleString()}
          </p>
          <p className="text-[11px] text-text-muted mt-0.5">
            {averageClassSize === null ? '—' : `~${averageClassSize}`} {t('executive.operations.avgClassSize')}
          </p>
        </div>

        <div className="p-3 rounded-xl bg-surface-secondary border border-border-light">
          <div className="flex items-center gap-1.5 text-theme-xs text-text-muted mb-1">
            <GraduationCap className="h-3.5 w-3.5 text-brand-600" />
            <span>{t('executive.operations.faculty')}</span>
          </div>
          <p className="text-xl font-extrabold text-text-primary">
            {totalTeachers.toLocaleString()}
          </p>
          <p className="text-[11px] text-text-muted mt-0.5">
            {studentTeacherRatio === null ? '—' : `1 : ${studentTeacherRatio}`} {t('executive.operations.teacherRatio')}
          </p>
        </div>
      </div>

      {/* Upcoming Milestones List */}
      <div className="space-y-3 pt-1">
        <h4 className="text-xs font-bold text-text-secondary flex items-center gap-1.5">
          <CalendarCheck className="h-3.5 w-3.5 text-brand-600" />
          {t('executive.operations.upcomingMilestones')}
        </h4>

        {upcomingCalendarEvents.length === 0 ? (
          <p className="text-xs text-text-muted text-center py-6 bg-surface-secondary/50 rounded-xl border border-dashed border-border-light">
            {t('calendar.noEvents')}
          </p>
        ) : (
          <div className="space-y-2">
            {upcomingCalendarEvents.map((evt) => {
              const eventTitle = isAr && evt.titleAr ? evt.titleAr : evt.title;
              const formattedDate = new Date(evt.startDate).toLocaleDateString(
                isAr ? 'ar-SA' : 'en-US',
                {
                  month: 'short',
                  day: 'numeric',
                }
              );

              return (
                <div
                  key={evt.id}
                  className="flex items-center justify-between p-2.5 rounded-xl bg-surface-secondary/70 border border-border-light text-xs hover:bg-surface-secondary transition-colors"
                >
                  <div className="min-w-0 flex-1 pr-2 rtl:pr-0 rtl:pl-2">
                    <p className="font-bold text-text-primary truncate">{eventTitle}</p>
                    <span className="text-[10px] text-brand-600 dark:text-brand-400 font-semibold uppercase tracking-wider">
                      {evt.eventType}
                    </span>
                  </div>
                  <span className="text-[11px] font-semibold text-text-muted shrink-0 bg-surface-tertiary px-2 py-1 rounded-md">
                    {formattedDate}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </IntelligenceCard>
  );
}

export default OperationalTelemetryCard;
