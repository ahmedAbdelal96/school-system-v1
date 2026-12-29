'use client';

import React from 'react';
import { useTranslations } from 'next-intl';
import { StudentNameWithCode } from '@/components/common/StudentNameWithCode';
import { useParentContext } from '@/features/parent-dashboard/context/ParentContext';
import { ChildSelector } from '@/features/parent-dashboard/components/ChildSelector';
import { RecentGradesWidget } from '@/features/parent-dashboard/components/widgets/RecentGradesWidget';
import { UpcomingExamsWidget } from '@/features/parent-dashboard/components/widgets/UpcomingExamsWidget';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { useRouter, useParams } from 'next/navigation';
import {
  GraduationCap,
  Clock,
  BookOpen,
  CalendarDays,
  Bus,
  HeartPulse,
  BarChart3,
  Users,
  AlertTriangle,
  Receipt,
  CheckCircle2,
  Wallet,
} from 'lucide-react';
import { KpiCard } from '@/components/dashboard/KpiCard';
import { RiskCenterCard, RiskAlert } from '@/components/dashboard/RiskCenterCard';
import { ActionToolbar } from '@/components/dashboard/ActionToolbar';

export default function ParentDashboardPage() {
  const t = useTranslations('parents');
  const { selectedChild, isLoading, children, error } = useParentContext();
  const router = useRouter();
  const params = useParams();
  const locale = (params.locale as string) || 'en';
  const isAr = locale === 'ar';

  // Loading State
  if (isLoading) {
    return (
      <div className="space-y-6 p-6">
        <div className="flex items-center justify-between">
          <div className="h-8 w-48 bg-surface-tertiary animate-pulse rounded-xl" />
          <div className="h-10 w-44 bg-surface-tertiary animate-pulse rounded-xl" />
        </div>
        <div className="h-28 w-full bg-surface-tertiary animate-pulse rounded-2xl" />
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <KpiCard key={i} title="" value="" isLoading />
          ))}
        </div>
      </div>
    );
  }

  // Error State
  if (error) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center p-6">
        <div className="max-w-md rounded-2xl border border-border-light bg-surface-elevated p-6 text-center shadow-theme-xs space-y-3">
          <AlertTriangle className="mx-auto h-10 w-10 text-rose-500" />
          <h2 className="text-lg font-bold text-text-primary">{t('loadError')}</h2>
          <p className="text-xs text-text-secondary">{t('loadError')}</p>
        </div>
      </div>
    );
  }

  // No children linked
  if (!children || children.length === 0) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center p-6 text-center">
        <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-surface-tertiary">
          <Users className="h-8 w-8 text-text-muted" />
        </div>
        <h2 className="mb-2 text-xl font-bold text-text-primary">{t('noChildrenLinked')}</h2>
        <p className="max-w-sm text-xs text-text-secondary">{t('contactAdminToLink')}</p>
      </div>
    );
  }

  // Build synthesized risk & action stream for the selected child
  const parentAlerts: RiskAlert[] = [];

  if (selectedChild) {
    if (selectedChild.attendanceRate < 85) {
      parentAlerts.push({
        id: 'attendance-warning',
        category: isAr ? 'الحضور والغياب' : 'ATTENDANCE',
        severity: 'CRITICAL',
        title: isAr ? 'انخفاض في نسبة الحضور' : 'Low Attendance Alert',
        message: isAr
          ? `نسبة حضور الطالب ${selectedChild.attendanceRate}% أقل من النسبة المقبولة.`
          : `Student attendance rate (${selectedChild.attendanceRate}%) has dropped below standard.`,
        actionUrl: `/${locale}/parent/attendance`,
        actionLabel: isAr ? 'سجل الحضور' : 'View Attendance',
      });
    }

    if (selectedChild.pendingHomework > 0) {
      parentAlerts.push({
        id: 'pending-hw',
        category: isAr ? 'الواجبات' : 'HOMEWORK',
        severity: 'WARNING',
        title: isAr ? 'واجبات دراسية معلقة' : 'Pending Homework Assignments',
        message: isAr
          ? `يوجد لدى الطالب ${selectedChild.pendingHomework} واجب دراسي بحاجة للإنجاز.`
          : `Student has ${selectedChild.pendingHomework} pending homework assignments due soon.`,
        actionUrl: `/${locale}/parent/grades`,
        actionLabel: isAr ? 'تفاصيل الواجبات' : 'View Details',
      });
    }

    if (selectedChild.upcomingExams > 0) {
      parentAlerts.push({
        id: 'upcoming-exams',
        category: isAr ? 'الامتحانات' : 'EXAMS',
        severity: 'INFO',
        title: isAr ? 'امتحانات قادمة' : 'Upcoming Exams Scheduled',
        message: isAr
          ? `يوجد لدى الطالب ${selectedChild.upcomingExams} اختبار مجدول خلال الفترة القادمة.`
          : `Student has ${selectedChild.upcomingExams} upcoming exams scheduled this term.`,
        actionUrl: `/${locale}/parent/grades`,
        actionLabel: isAr ? 'جدول الاختبارات' : 'Exam Schedule',
      });
    }
  }

  const quickActions = [
    ...(selectedChild ? [{
      label: isAr ? 'شحن المحفظة' : 'Top up wallet',
      href: `/parent/children/${selectedChild.studentId}/wallet/top-up`,
      icon: <Wallet className="h-4 w-4" />,
      variant: 'outline' as const,
    }] : []),
    {
      label: t('viewGrades'),
      href: '/parent/grades',
      icon: <BarChart3 className="h-4 w-4" />,
      variant: 'outline' as const,
    },
    {
      label: t('viewAttendance'),
      href: '/parent/attendance',
      icon: <Clock className="h-4 w-4" />,
      variant: 'outline' as const,
    },
    {
      label: isAr ? 'الفواتير والرسوم' : 'Tuition & Fees',
      href: '/parent/finance',
      icon: <Receipt className="h-4 w-4" />,
      variant: 'outline' as const,
    },
    {
      label: t('viewMedical'),
      href: selectedChild ? `/parent/children/${selectedChild.studentId}/medical` : '/parent/medical',
      icon: <HeartPulse className="h-4 w-4" />,
      variant: 'outline' as const,
    },
  ];

  return (
    <div className="space-y-6 p-6">
      {/* Header & Child Selector */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-text-primary">{t('welcomeBack')}</h1>
          {selectedChild && (
            <p className="text-xs text-text-muted mt-0.5">
              {t('dashboardSubtitle', { name: selectedChild.studentName })}
            </p>
          )}
        </div>
        <ChildSelector />
      </div>

      {/* Selected Child Identity Banner */}
      {selectedChild ? (
        <>
          <div className="flex items-center gap-4 rounded-2xl border border-border-light bg-surface-elevated p-5 shadow-theme-xs">
            <Avatar className="h-14 w-14 ring-2 ring-primary/20">
              <AvatarImage src={selectedChild.avatar ?? ''} alt={selectedChild.studentName} />
              <AvatarFallback className="bg-primary/10 text-lg font-bold text-primary">
                {selectedChild.studentName.charAt(0)}
              </AvatarFallback>
            </Avatar>
            <div className="flex-1 min-w-0">
              <p className="text-lg font-bold text-text-primary"><StudentNameWithCode name={locale === 'ar' ? selectedChild.studentNameAr || selectedChild.studentName : selectedChild.studentName} code={selectedChild.studentCode} /></p>
              <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-text-secondary">
                {selectedChild.className && (
                  <span className="flex items-center gap-1 font-semibold text-text-primary">
                    <GraduationCap className="h-3.5 w-3.5 text-brand-600" />
                    {selectedChild.className}
                  </span>
                )}
                {selectedChild.gradeLevelName && (
                  <span className="text-text-muted">{selectedChild.gradeLevelName}</span>
                )}
                {selectedChild.relationship && (
                  <span className="rounded-full bg-brand-500/10 px-2 py-0.5 text-[11px] font-bold text-brand-600 dark:text-brand-400">
                    {t(selectedChild.relationship.toLowerCase() as 'father' | 'mother' | 'guardian') ?? selectedChild.relationship}
                  </span>
                )}
              </div>
            </div>

            {/* Bus status */}
            {selectedChild.busStatus && (
              <div className="hidden sm:flex flex-col items-end gap-1 text-right rtl:text-left">
                <div className="flex items-center gap-1.5 text-xs font-semibold">
                  <Bus
                    className={`h-4 w-4 ${
                      selectedChild.busStatus.isOnBus ? 'text-emerald-600' : 'text-text-muted'
                    }`}
                  />
                  <span className={selectedChild.busStatus.isOnBus ? 'text-emerald-600' : 'text-text-muted'}>
                    {selectedChild.busStatus.isOnBus ? t('onBoard') : t('notOnBoard')}
                  </span>
                </div>
                <span className="text-[11px] text-text-muted">
                  {selectedChild.busStatus.routeName ?? t('noBusAssigned')}
                </span>
              </div>
            )}
          </div>

          {/* Action Toolbar */}
          <div className="rounded-2xl border border-border-light bg-surface-elevated p-4 shadow-theme-xs">
            <ActionToolbar
              title={isAr ? 'الخدمات السريعة لولي الأمر' : 'Parent Quick Access'}
              actions={quickActions}
            />
          </div>

          {/* Risk Center (Alerts & Action Stream) */}
          {parentAlerts.length > 0 && (
            <RiskCenterCard
              title={isAr ? 'تنبيهات ومتابعات الطالب' : 'Student Action Stream'}
              subtitle={isAr ? 'إشعارات ومتابعات أكاديمية وتنظيمية' : 'Important notifications regarding child attendance and assignments'}
              alerts={parentAlerts}
              criticalBadgeLabel={isAr ? 'حرج' : 'Critical'}
            />
          )}

          {/* KPI Summary Pillars */}
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            <KpiCard
              title={t('attendanceRate')}
              value={`${selectedChild.attendanceRate}%`}
              delta={{
                value: `${selectedChild.attendanceRate}%`,
                isPositive: selectedChild.attendanceRate >= 90,
                label: selectedChild.attendanceRate >= 90 ? 'Healthy' : 'Below Target',
              }}
              icon={<Clock className="h-4 w-4" />}
              iconBg="bg-emerald-500/10"
              iconColor="text-emerald-600 dark:text-emerald-400"
              linkHref={`/${locale}/parent/attendance`}
              footer={
                <span>
                  {selectedChild.lastAttendance
                    ? t('lastPresent', { date: selectedChild.lastAttendance.date })
                    : t('noAttendanceData')}
                </span>
              }
            />

            <KpiCard
              title={t('averageGrade')}
              value={selectedChild.averageGrade != null ? `${selectedChild.averageGrade}%` : '—'}
              delta={{
                value: selectedChild.averageGrade != null ? `${selectedChild.averageGrade}%` : '—',
                isPositive: (selectedChild.averageGrade ?? 0) >= 80,
                label: 'Cumulative',
              }}
              icon={<BarChart3 className="h-4 w-4" />}
              iconBg="bg-brand-500/10"
              iconColor="text-brand-600 dark:text-brand-400"
              linkHref={`/${locale}/parent/grades`}
              footer={<span>Academic Standing</span>}
            />

            <KpiCard
              title={t('pendingHomework')}
              value={selectedChild.pendingHomework}
              delta={{
                value: selectedChild.pendingHomework,
                isPositive: selectedChild.pendingHomework === 0,
                label: 'Active Tasks',
              }}
              icon={<BookOpen className="h-4 w-4" />}
              iconBg="bg-amber-500/10"
              iconColor="text-amber-600 dark:text-amber-400"
              linkHref={`/${locale}/parent/grades`}
              footer={<span>Due Assignments</span>}
            />

            <KpiCard
              title={t('upcomingExams')}
              value={selectedChild.upcomingExams}
              delta={{
                value: selectedChild.upcomingExams,
                isPositive: true,
                label: 'Scheduled',
              }}
              icon={<CalendarDays className="h-4 w-4" />}
              iconBg="bg-blue-500/10"
              iconColor="text-blue-600 dark:text-blue-400"
              linkHref={`/${locale}/parent/grades`}
              footer={<span>Upcoming Assessments</span>}
            />
          </div>

          {/* Intelligence Widgets */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <div className="lg:col-span-2">
              <RecentGradesWidget />
            </div>
            <div>
              <UpcomingExamsWidget />
            </div>
          </div>
        </>
      ) : (
        <div className="flex min-h-[40vh] items-center justify-center rounded-2xl border border-border-light bg-surface-elevated p-6 text-center">
          <div>
            <GraduationCap className="mx-auto mb-3 h-10 w-10 text-text-muted opacity-50" />
            <p className="text-xs text-text-secondary">{t('noChildSelected')}</p>
          </div>
        </div>
      )}
    </div>
  );
}
