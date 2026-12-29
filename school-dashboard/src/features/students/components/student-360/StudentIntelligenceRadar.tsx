'use client';

import React from 'react';
import { useLocale } from 'next-intl';
import {
  Activity,
  GraduationCap,
  Clock,
  Heart,
  ShieldCheck,
  CreditCard,
} from 'lucide-react';
import { IntelligenceCard } from '@/components/dashboard/IntelligenceCard';
import type { StudentIntelligenceData } from '@/types/students';

interface StudentIntelligenceRadarProps {
  intelligence?: StudentIntelligenceData;
  isLoading?: boolean;
}

export function StudentIntelligenceRadar({
  intelligence,
  isLoading,
}: StudentIntelligenceRadarProps) {
  const locale = useLocale();
  const isAr = locale === 'ar';

  if (isLoading) {
    return (
      <IntelligenceCard
        title={isAr ? 'ملخص الطالب' : 'Student overview'}
        subtitle={
          isAr
            ? 'الدرجات والحضور والموقف المالي حسب البيانات المتاحة'
            : 'Grades, attendance and financial status from available records'
        }
        isLoading
      />
    );
  }

  if (!intelligence) return null;

  const { radar, truancyRisk, financialHealth } = intelligence;

  // Visual status for overall health
  const overallScore = radar?.overallHealthScore;
  const isExcellent = overallScore != null && overallScore >= 85;
  const isGood = overallScore != null && overallScore >= 70 && overallScore < 85;

  const scoreBadgeBg = isExcellent
    ? 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20'
    : isGood
    ? 'bg-blue-500/10 text-blue-600 border-blue-500/20'
    : 'bg-amber-500/10 text-amber-600 border-amber-500/20';

  const truancyBadge = {
    LOW: {
      label: isAr ? 'معدل انتظام عالي' : 'Low Truancy Risk',
      classes: 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20',
    },
    MEDIUM: {
      label: isAr ? 'تنبيه انتظام متوسط' : 'Medium Attendance Risk',
      classes: 'bg-amber-500/10 text-amber-600 border-amber-500/20',
    },
    HIGH: {
      label: isAr ? 'خطر انقطاع مرتفع' : 'High Truancy Risk',
      classes: 'bg-rose-500/10 text-rose-600 border-rose-500/20',
    },
  }[truancyRisk || 'LOW'];

  return (
    <IntelligenceCard
      title={isAr ? 'ملخص الطالب' : 'Student overview'}
      subtitle={
        isAr
          ? 'الدرجات والحضور والموقف المالي حسب البيانات المتاحة'
          : 'Grades, attendance and financial status from available records'
      }
      icon={<Activity className="h-4 w-4" />}
      iconBg="bg-primary/10"
      iconColor="text-primary"
    >
      {/* Header Badges */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2">
        {truancyRisk && <span
          className={`px-2.5 py-1 rounded-full text-xs font-bold border ${truancyBadge.classes}`}
        >
          {truancyBadge.label}
        </span>}
        {overallScore != null && <div
          className={`flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-extrabold border ${scoreBadgeBg}`}
        >
          <ShieldCheck className="h-3.5 w-3.5" />
          <span>{overallScore}% {isAr ? 'المؤشر العام' : 'Overall score'}</span>
        </div>}
      </div>

      {/* Dimensional Metric Bars */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {/* 1. Academic Score */}
        <div className="p-3.5 rounded-xl bg-surface-secondary/50 border border-border-light space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="flex items-center gap-1.5 font-medium text-text-secondary">
              <GraduationCap className="h-3.5 w-3.5 text-blue-600" />
              {isAr ? 'الأداء الأكاديمي' : 'Academic Score'}
            </span>
            <span className="font-bold text-text-primary">{radar.academicScore == null ? '—' : `${radar.academicScore}%`}</span>
          </div>
          {radar.academicScore != null && <div className="h-2 w-full rounded-full bg-surface-tertiary overflow-hidden">
            <div
              className="h-full bg-blue-500 rounded-full transition-all duration-500"
              style={{ width: `${Math.min(100, Math.max(0, radar.academicScore))}%` }}
            />
          </div>}
        </div>

        {/* 2. Attendance Score */}
        <div className="p-3.5 rounded-xl bg-surface-secondary/50 border border-border-light space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="flex items-center gap-1.5 font-medium text-text-secondary">
              <Clock className="h-3.5 w-3.5 text-emerald-600" />
              {isAr ? 'نسبة الحضور' : 'Attendance Rate'}
            </span>
            <span className="font-bold text-text-primary">{radar.attendanceScore == null ? '—' : `${radar.attendanceScore}%`}</span>
          </div>
          {radar.attendanceScore != null && <div className="h-2 w-full rounded-full bg-surface-tertiary overflow-hidden">
            <div
              className="h-full bg-emerald-500 rounded-full transition-all duration-500"
              style={{ width: `${Math.min(100, Math.max(0, radar.attendanceScore))}%` }}
            />
          </div>}
        </div>

        {/* 3. Behavioral Standing */}
        <div className="p-3.5 rounded-xl bg-surface-secondary/50 border border-border-light space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="flex items-center gap-1.5 font-medium text-text-secondary">
              <Heart className="h-3.5 w-3.5 text-purple-600" />
              {isAr ? 'السلوك والانضباط' : 'Behavioral Standing'}
            </span>
            <span className="font-bold text-text-primary">{radar.behavioralScore == null ? '—' : `${radar.behavioralScore}%`}</span>
          </div>
          {radar.behavioralScore != null && <div className="h-2 w-full rounded-full bg-surface-tertiary overflow-hidden">
            <div
              className="h-full bg-purple-500 rounded-full transition-all duration-500"
              style={{ width: `${Math.min(100, Math.max(0, radar.behavioralScore))}%` }}
            />
          </div>}
        </div>

        {/* 4. Financial Standing */}
        <div className="p-3.5 rounded-xl bg-surface-secondary/50 border border-border-light space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="flex items-center gap-1.5 font-medium text-text-secondary">
              <CreditCard className="h-3.5 w-3.5 text-amber-600" />
              {isAr ? 'الموقف المالي' : 'Financial Status'}
            </span>
            <span
              className={`font-bold ${
                financialHealth.isMasked || financialHealth.status == null || financialHealth.status === 'NO_INVOICES'
                  ? 'text-text-muted'
                  : financialHealth.status === 'CLEAR'
                  ? 'text-emerald-600'
                  : financialHealth.status === 'PENDING'
                  ? 'text-amber-600'
                  : 'text-rose-600'
              }`}
            >
              {financialHealth.isMasked || financialHealth.status == null
                ? (isAr ? 'غير متاح' : 'Unavailable')
                : financialHealth.status === 'NO_INVOICES'
                ? (isAr ? 'لا توجد فواتير' : 'No invoices')
                : financialHealth.status === 'CLEAR'
                ? isAr
                  ? 'مسدد بالكامل'
                  : 'Clear'
                : financialHealth.status === 'PENDING'
                ? isAr
                  ? 'مستحق'
                  : 'Pending'
                : isAr
                ? 'متأخر'
                : 'Overdue'}
            </span>
          </div>
          {radar.financialScore != null && !financialHealth.isMasked && <div className="h-2 w-full rounded-full bg-surface-tertiary overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                financialHealth.status === 'CLEAR'
                  ? 'bg-emerald-500'
                  : financialHealth.status === 'PENDING'
                  ? 'bg-amber-500'
                  : 'bg-rose-500'
              }`}
              style={{ width: `${Math.min(100, Math.max(0, radar.financialScore))}%` }}
            />
          </div>}
        </div>
      </div>
    </IntelligenceCard>
  );
}

export default StudentIntelligenceRadar;
