'use client';

import React from 'react';
import { useTranslations, useLocale } from 'next-intl';
import { useRouter, useParams } from 'next/navigation';
import { useAuth } from '@/lib/auth';
import { useAllClasses } from '@/lib/api/hooks/use-classes';
import { useTeacherSubjectList } from '@/lib/api/hooks/use-teacher-subjects';
import { useHomeworkStats, useUngradedSubmissions } from '@/lib/api/hooks/use-homework';
import { useExamList } from '@/lib/api/hooks/use-exams';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
  BookOpen,
  ClipboardList,
  GraduationCap,
  Users,
  CalendarDays,
  PenLine,
  ChevronRight,
  Clock,
  CheckCircle2,
  FileText,
  BarChart3,
  Sparkles,
} from 'lucide-react';
import { KpiCard } from '@/components/dashboard/KpiCard';
import { RiskCenterCard, RiskAlert } from '@/components/dashboard/RiskCenterCard';
import { ActionToolbar } from '@/components/dashboard/ActionToolbar';
import { StudentNameWithCode } from '@/components/common/StudentNameWithCode';
import { IntelligenceCard } from '@/components/dashboard/IntelligenceCard';
import { EmployeeCommandCenter } from '@/components/employee/EmployeeCommandCenter';
import { Button } from '@/components/ui/button';

export default function TeacherDashboardPage() {
  const t = useTranslations('dashboard');
  const locale = useLocale();
  const params = useParams();
  const localeParam = (params.locale as string) || 'en';
  const isAr = locale === 'ar';
  const router = useRouter();
  const { user } = useAuth();

  const { data: classes, isLoading: classesLoading } = useAllClasses();
  const { data: subjects, isLoading: subjectsLoading } = useTeacherSubjectList();
  const { data: hwStats, isLoading: hwLoading } = useHomeworkStats();
  const hwStatsData = (hwStats as any)?.data ?? hwStats;
  const { data: ungradedData, isLoading: ungradedLoading } = useUngradedSubmissions();
  const { data: examsData, isLoading: examsLoading } = useExamList({
    limit: 5,
  });

  const classesList = (classes as any)?.data ?? [];
  const subjectsList = Array.isArray(subjects) ? subjects : (subjects as any)?.data ?? [];
  const ungradedList = Array.isArray(ungradedData)
    ? ungradedData
    : (ungradedData as any)?.data ?? [];
  const upcomingExams = (examsData as any)?.data ?? [];

  const isLoading =
    classesLoading || subjectsLoading || hwLoading || ungradedLoading || examsLoading;

  const go = (path: string) => router.push(`/${localeParam}/teacher/${path}`);

  if (isLoading) {
    return (
      <div className="space-y-6 p-6">
        <div className="h-20 w-full bg-surface-tertiary animate-pulse rounded-2xl" />
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <KpiCard key={i} title="" value="" isLoading />
          ))}
        </div>
      </div>
    );
  }

  const teacherActions = [
    {
      label: isAr ? 'تسجيل الحضور' : 'Take Attendance',
      onClick: () => go('attendance/take'),
      icon: <CheckCircle2 className="h-4 w-4" />,
      variant: 'default' as const,
    },
    {
      label: isAr ? 'رصد الدرجات' : 'Enter Grades',
      onClick: () => go('grades'),
      icon: <BarChart3 className="h-4 w-4" />,
      variant: 'outline' as const,
    },
    {
      label: isAr ? 'طابور التصحيح' : 'Grading Queue',
      onClick: () => go('homework/grading'),
      icon: <PenLine className="h-4 w-4" />,
      variant: 'outline' as const,
    },
    {
      label: isAr ? 'الواجبات' : 'Homework',
      onClick: () => go('homework'),
      icon: <ClipboardList className="h-4 w-4" />,
      variant: 'outline' as const,
    },
    {
      label: isAr ? 'المواد التعليمية' : 'Materials',
      onClick: () => go('subject-materials'),
      icon: <FileText className="h-4 w-4" />,
      variant: 'outline' as const,
    },
  ];

  return (
    <div className="space-y-6 p-6">
      {/* Welcome & Teacher Identity Banner */}
      <div className="flex items-center gap-4 rounded-2xl border border-border-light bg-surface-elevated p-5 shadow-theme-xs">
        <Avatar className="h-14 w-14 ring-2 ring-primary/20">
          <AvatarImage src={user?.avatar ?? ''} alt={user?.firstName ?? ''} />
          <AvatarFallback className="bg-primary/10 text-lg font-bold text-primary">
            {user?.firstName?.charAt(0) ?? 'T'}
          </AvatarFallback>
        </Avatar>
        <div className="flex-1 min-w-0">
          <h1 className="text-xl font-extrabold text-text-primary">
            {isAr ? 'مرحباً' : 'Welcome back'}, {user?.firstName} {user?.lastName}
          </h1>
          <p className="text-xs text-text-muted mt-0.5">
            {isAr
              ? 'مركز القيادة الموحد لإدارة يوم العمل الصفي ومتابعة الأولويات'
              : 'Unified daily operating workspace for classroom teaching, grading, and priority execution'}
          </p>
        </div>
      </div>

      {/* Unified Employee Command Center (Brief, Priority Queue, Telemetry, Timeline) */}
      <EmployeeCommandCenter customActions={teacherActions} />

      {/* KPI Overview */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <KpiCard
          title={isAr ? 'الفصول الدراسية' : 'Assigned Classes'}
          value={classesList.length}
          delta={{
            value: classesList.length,
            isPositive: true,
            label: 'Active Sections',
          }}
          icon={<Users className="h-4 w-4" />}
          iconBg="bg-brand-500/10"
          iconColor="text-brand-600 dark:text-brand-400"
          linkHref={`/${localeParam}/teacher/my-classes`}
          footer={<span>{isAr ? 'استعراض الطلاب والفصول' : 'Manage Class Roster'}</span>}
        />

        <KpiCard
          title={isAr ? 'المواد المقررة' : 'Teaching Subjects'}
          value={subjectsList.length}
          delta={{
            value: subjectsList.length,
            isPositive: true,
            label: 'Curriculums',
          }}
          icon={<BookOpen className="h-4 w-4" />}
          iconBg="bg-blue-500/10"
          iconColor="text-blue-600 dark:text-blue-400"
          linkHref={`/${localeParam}/teacher/my-subjects`}
          footer={<span>{isAr ? 'المقررات النشطة' : 'Active Curricula'}</span>}
        />

        <KpiCard
          title={isAr ? 'واجبات نشطة' : 'Active Homework'}
          value={hwStatsData?.activeHomework ?? 0}
          delta={{
            value: hwStatsData?.ungradedSubmissions ?? 0,
            isPositive: (hwStatsData?.ungradedSubmissions ?? 0) === 0,
            label: isAr ? 'بحاجة تصحيح' : 'need grading',
          }}
          icon={<ClipboardList className="h-4 w-4" />}
          iconBg="bg-amber-500/10"
          iconColor="text-amber-600 dark:text-amber-400"
          linkHref={`/${localeParam}/teacher/homework`}
          footer={
            <span>
              {hwStatsData?.ungradedSubmissions
                ? `${hwStatsData.ungradedSubmissions} ${isAr ? 'تسليم معلق' : 'pending submissions'}`
                : isAr
                ? 'تم تصحيح الكل'
                : 'All Submissions Graded'}
            </span>
          }
        />

        <KpiCard
          title={isAr ? 'امتحانات قادمة' : 'Upcoming Exams'}
          value={upcomingExams.length}
          delta={{
            value: upcomingExams.length,
            isPositive: true,
            label: 'Scheduled',
          }}
          icon={<CalendarDays className="h-4 w-4" />}
          iconBg="bg-emerald-500/10"
          iconColor="text-emerald-600 dark:text-emerald-400"
          linkHref={`/${localeParam}/teacher/exams`}
          footer={<span>{isAr ? 'مواعيد التقييمات' : 'Assessments Schedule'}</span>}
        />
      </div>

      {/* Intelligence & Queue Row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Grading Queue Intelligence Card */}
        <IntelligenceCard
          title={isAr ? 'طابور تصحيح الواجبات' : 'Grading Queue'}
          subtitle={
            isAr
              ? 'التسليمات الأخيرة التي تتطلب مراجعة ورصد الدرجات'
              : 'Recent homework submissions requiring evaluation and feedback'
          }
          icon={<PenLine className="h-4 w-4" />}
          iconBg="bg-amber-500/10"
          iconColor="text-amber-600 dark:text-amber-400"
          actionHref={`/${localeParam}/teacher/homework/grading`}
          actionLabel={isAr ? 'فتح الطابور بالكامل' : 'Open Full Queue'}
        >
          {ungradedList.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-8 text-center bg-surface-secondary/40 rounded-xl border border-dashed border-border-light space-y-2">
              <CheckCircle2 className="h-6 w-6 text-emerald-600 dark:text-emerald-400" />
              <p className="text-xs text-text-muted font-medium">
                {isAr ? 'لا توجد واجبات معلقة حالياً — كل شيء مكتمل!' : 'All caught up! No pending homework to grade.'}
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {ungradedList.slice(0, 5).map((item: any) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between p-3 rounded-xl bg-surface-secondary border border-border-light text-xs hover:bg-surface-secondary/80 transition-colors"
                >
                  <div className="min-w-0 flex-1 pr-2 rtl:pr-0 rtl:pl-2">
                    <p className="font-bold text-text-primary truncate">
                      <StudentNameWithCode name={item.studentName || item.student?.user?.fullName || 'Student'} code={item.studentCode || item.student?.studentCode} />
                    </p>
                    <p className="text-[11px] text-text-muted truncate">
                      {item.homeworkTitle || item.homework?.title || 'Assignment'}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => go(`homework/grading?id=${item.id}`)}
                    className="h-7 text-xs font-semibold px-2.5 shrink-0"
                  >
                    {isAr ? 'تصحيح' : 'Grade'}
                  </Button>
                </div>
              ))}
            </div>
          )}
        </IntelligenceCard>

        {/* Upcoming Exams Intelligence Card */}
        <IntelligenceCard
          title={isAr ? 'الامتحانات والتقييمات القادمة' : 'Upcoming Exams & Assessments'}
          subtitle={
            isAr
              ? 'الجدول الزمني للاختبارات النهائية والشهرية'
              : 'Upcoming assessment dates and class testing schedules'
          }
          icon={<GraduationCap className="h-4 w-4" />}
          iconBg="bg-blue-500/10"
          iconColor="text-blue-600 dark:text-blue-400"
          actionHref={`/${localeParam}/teacher/exams`}
          actionLabel={isAr ? 'إدارة الامتحانات' : 'Manage Exams'}
        >
          {upcomingExams.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-8 text-center bg-surface-secondary/40 rounded-xl border border-dashed border-border-light space-y-2">
              <CalendarDays className="h-6 w-6 text-text-muted/60" />
              <p className="text-xs text-text-muted font-medium">
                {isAr ? 'لا توجد امتحانات قادمة مجدولة' : 'No upcoming exams scheduled.'}
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {upcomingExams.slice(0, 5).map((exam: any) => (
                <div
                  key={exam.id}
                  className="flex items-center justify-between p-3 rounded-xl bg-surface-secondary border border-border-light text-xs hover:bg-surface-secondary/80 transition-colors"
                >
                  <div className="min-w-0 flex-1 pr-2 rtl:pr-0 rtl:pl-2">
                    <p className="font-bold text-text-primary truncate">
                      {exam.title || exam.subject?.name || 'Exam'}
                    </p>
                    <span className="text-[10px] text-brand-600 dark:text-brand-400 font-bold uppercase">
                      {exam.type || 'EXAM'} • {exam.class?.name || 'Class'}
                    </span>
                  </div>
                  <span className="text-[11px] font-semibold text-text-muted bg-surface-tertiary px-2 py-1 rounded-md shrink-0">
                    {exam.date ? new Date(exam.date).toLocaleDateString(isAr ? 'ar-SA' : 'en-US', { month: 'short', day: 'numeric' }) : 'Scheduled'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </IntelligenceCard>
      </div>
    </div>
  );
}
