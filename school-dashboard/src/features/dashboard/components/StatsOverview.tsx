'use client';

import React from 'react';
import { useTranslations } from 'next-intl';
import {
  GraduationCap,
  Clock,
  Award,
  CreditCard,
  UserPlus,
  TrendingUp,
} from 'lucide-react';
import { KpiCard } from '@/components/dashboard/KpiCard';
import type { ExecutiveKpis } from '@/types/dashboard';

interface StatsOverviewProps {
  kpis?: ExecutiveKpis;
  isLoading?: boolean;
}

export function StatsOverview({ kpis, isLoading }: StatsOverviewProps) {
  const t = useTranslations('dashboard');

  if (isLoading || !kpis) {
    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <KpiCard key={i} title="" value="" isLoading />
        ))}
      </div>
    );
  }

  const { students, attendance, academic, finance } = kpis;
  const attendanceRate = attendance.todayAttendanceRate;

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {/* 1. Students Pillar */}
      <KpiCard
        title={t('stats.students')}
        value={students.totalActive}
        delta={{
          value: `+${students.newAdmissionsThisMonth}`,
          label: t('stats.newAdmissions'),
          isPositive: true,
          icon: <UserPlus className="h-3.5 w-3.5" />,
        }}
        icon={<GraduationCap className="h-4 w-4" />}
        iconBg="bg-brand-500/10"
        iconColor="text-brand-600 dark:text-brand-400"
        linkHref="/admin/students"
        footer={
          students.pendingPlacement === null ? (
            <span>{t('stats.noCurrentYear')}</span>
          ) : students.pendingPlacement > 0 ? (
            <span className="text-amber-600 font-medium">
              {students.pendingPlacement} {t('stats.pendingPlacements')}
            </span>
          ) : (
            <span>{t('stats.noPendingPlacements')}</span>
          )
        }
      />

      {/* 2. Attendance Pillar */}
      <KpiCard
        title={t('stats.todayAttendance')}
        value={attendanceRate === null ? '—' : `${attendanceRate}%`}
        delta={attendanceRate === null ? undefined : {
          value: `${attendance.absencesToday} ${t('stats.absences')}`,
          isPositive: attendanceRate >= 90,
          label: `• ${attendance.lateToday} ${t('stats.late')}`,
        }}
        icon={<Clock className="h-4 w-4" />}
        iconBg="bg-emerald-500/10"
        iconColor="text-emerald-600 dark:text-emerald-400"
        linkHref="/admin/attendance"
        footer={
          attendanceRate === null ? <span>{t('stats.noAttendance')}</span> : <div className="w-full bg-surface-tertiary rounded-full h-1.5 overflow-hidden">
            <div
              className={`h-full rounded-full ${
                attendanceRate >= 90
                  ? 'bg-emerald-500'
                  : attendanceRate >= 80
                  ? 'bg-amber-500'
                  : 'bg-rose-500'
              }`}
              style={{
                width: `${Math.min(100, Math.max(0, attendanceRate))}%`,
              }}
            />
          </div>
        }
      />

      {/* 3. Academic Standard Pillar */}
      <KpiCard
        title={t('stats.academicAvg')}
        value={academic.averageGrade === null ? '—' : `${academic.averageGrade.toFixed(1)}%`}
        delta={academic.passingRate === null ? undefined : {
          value: `${academic.passingRate.toFixed(0)}%`,
          label: t('stats.passingRate'),
          isPositive: academic.passingRate >= 80,
          icon: <TrendingUp className="h-3.5 w-3.5" />,
        }}
        icon={<Award className="h-4 w-4" />}
        iconBg="bg-purple-500/10"
        iconColor="text-purple-600 dark:text-purple-400"
        linkHref="/admin/gradebook"
        footer={
          <span>
            {academic.averageGrade === null ? t('stats.noGrades') : t('stats.gradeCounts', { high: academic.studentsAbove90, low: academic.studentsBelow60 })}
          </span>
        }
      />

      {/* 4. Financial Velocity Pillar */}
      <KpiCard
        title={t('stats.tuitionCollected')}
        value={`${finance.totalCollected.toLocaleString()} ${finance.currency}`}
        delta={finance.collectionRate === null ? undefined : {
          value: `${finance.collectionRate.toFixed(1)}%`,
          label: t('stats.collectionRate'),
          isPositive: finance.collectionRate >= 70,
        }}
        icon={<CreditCard className="h-4 w-4" />}
        iconBg="bg-amber-500/10"
        iconColor="text-amber-600 dark:text-amber-400"
        linkHref="/admin/fees/invoices"
        isMasked={finance.isMasked}
        maskedNotice={t('executive.financial.maskedNotice')}
        footer={
          finance.isMasked ? (
            <span>{t('executive.financial.maskedNotice')}</span>
          ) : finance.overdueFees > 0 ? (
            <span className="text-rose-600 font-semibold">
              {finance.overdueFees.toLocaleString()} {finance.currency} {t('stats.overdueTuition')}
            </span>
          ) : (
            <span>{t('stats.noOverdue')}</span>
          )
        }
      />
    </div>
  );
}

export default StatsOverview;
