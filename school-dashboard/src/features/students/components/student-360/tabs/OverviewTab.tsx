'use client';

import React from 'react';
import { useLocale } from 'next-intl';
import {
  User,
  GraduationCap,
  ArrowLeftRight,
  Clock,
  BookOpen,
  CreditCard,
  Users,
  History,
  ChevronRight,
  AlertCircle,
  HeartPulse,
} from 'lucide-react';
import Button from '@/components/ui/button/Button';
import { Student } from '@/types/students';
import { StudentEnrollmentDetails } from '@/lib/api/student-placement';
import { useStudentIntelligence } from '@/lib/api/hooks/use-students';
import { Student360TabKey } from '../Student360Tabs';
import { StudentIntelligenceRadar } from '../StudentIntelligenceRadar';
import { StudentAlertsBanner } from '../StudentAlertsBanner';
import { FamilySiblingsCard } from '../FamilySiblingsCard';
import { StudentProfileCards } from '../StudentProfileCards';
import type { StudentProfile360 } from '@/types/student-profile';

interface OverviewTabProps {
  student: Student;
  enrollment: StudentEnrollmentDetails | null;
  onNavigateTab: (tab: Student360TabKey) => void;
  canViewFees?: boolean;
  profile?: StudentProfile360;
  isProfileLoading?: boolean;
  isProfileError?: boolean;
  onRetryProfile?: () => void;
}

export function OverviewTab({
  student,
  enrollment,
  onNavigateTab,
  canViewFees = true,
  profile,
  isProfileLoading = false,
  isProfileError = false,
  onRetryProfile,
}: OverviewTabProps) {
  const locale = useLocale();
  const isAr = locale === 'ar';

  const user = student.users;
  const gradeName =
    isAr && enrollment?.gradeLevels?.nameAr
      ? enrollment.gradeLevels.nameAr
      : enrollment?.gradeLevels?.name;
  const className = enrollment?.classes?.name;
  const placementStatus = enrollment?.placementStatus || 'pending';

  // Fetch 360 Intelligence Data (Radar, Alerts, Siblings)
  const { data: intelligence, isLoading: isIntelligenceLoading } =
    useStudentIntelligence(student.id);

  return (
    <div className="space-y-6">
      {/* 0. Day-one overview cards + open alerts (profile360, year-scoped) */}
      <StudentProfileCards
        profile={profile}
        isLoading={isProfileLoading}
        isError={isProfileError}
        onRetry={() => onRetryProfile?.()}
        onNavigateTab={onNavigateTab}
        canViewFees={canViewFees}
      />

      {/* 1. Cross-Domain Actionable Alerts Banner */}
      {intelligence?.alerts && intelligence.alerts.length > 0 && (
        <StudentAlertsBanner
          alerts={intelligence.alerts}
          onNavigateTab={onNavigateTab}
        />
      )}

      {/* 2. Enrollment Status Notices */}
      {!enrollment && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-800 dark:bg-amber-950/30 dark:text-amber-300 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <AlertCircle className="h-5 w-5 shrink-0 text-amber-600" />
            <div>
              <span className="font-bold block">
                {isAr
                  ? 'الطالب غير مقيد في العام الدراسي المختار'
                  : 'Student is not enrolled in the selected academic year'}
              </span>
              <span>
                {isAr
                  ? 'قم بإضافة قيد أكاديمي جديد للبدء بتسكين الطالب في الفصل.'
                  : 'Add an academic enrollment record to assign the student to a class.'}
              </span>
            </div>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => onNavigateTab('academic')}
            className="shrink-0 bg-white"
          >
            {isAr ? 'القيد الأكاديمي' : 'Academic Enrollment'}
          </Button>
        </div>
      )}

      {enrollment && placementStatus === 'pending' && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-800 dark:bg-amber-950/30 dark:text-amber-300 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <AlertCircle className="h-5 w-5 shrink-0 text-amber-600" />
            <div>
              <span className="font-bold block">
                {isAr
                  ? 'الطالب بانتظار التسكين في فصل'
                  : 'Student is awaiting section placement'}
              </span>
              <span>
                {isAr
                  ? 'تم تسجيل القيد في المرحلة، لكن لم يتم تخصيص فصل دراسي بعد.'
                  : 'Enrollment exists for grade, but section placement is still pending.'}
              </span>
            </div>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => onNavigateTab('placement')}
            className="shrink-0 bg-white"
          >
            {isAr ? 'تسكين الطالب' : 'Assign Section'}
          </Button>
        </div>
      )}

      {/* 3. Executive Health Radar Component */}
      <StudentIntelligenceRadar
        intelligence={intelligence}
        isLoading={isIntelligenceLoading}
      />

      {/* 4. Core Information Grid */}
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {/* Profile Summary Card */}
        <div className="rounded-2xl border border-border-strong bg-surface-primary p-5 shadow-theme-xs space-y-3">
          <div className="flex items-center justify-between border-b border-border-light pb-3">
            <h3 className="text-sm font-bold text-text-primary flex items-center gap-2">
              <User className="h-4 w-4 text-primary" />
              <span>{isAr ? 'بيانات الطالب' : 'Student Profile'}</span>
            </h3>
            <button
              type="button"
              onClick={() => onNavigateTab('profile')}
              className="text-xs text-primary hover:underline font-semibold flex items-center gap-1"
            >
              <span>{isAr ? 'عرض' : 'View'}</span>
              <ChevronRight className="h-3 w-3 rtl:rotate-180" />
            </button>
          </div>

          <div className="space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-text-secondary">
                {isAr ? 'رقم القبول:' : 'Admission #:'}
              </span>
              <span className="font-semibold">
                {student.admissionNumber || '—'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-text-secondary">
                {isAr ? 'الهاتف:' : 'Phone:'}
              </span>
              <span className="font-semibold">{user?.phone || '—'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-text-secondary">
                {isAr ? 'البريد:' : 'Email:'}
              </span>
              <span className="font-semibold truncate max-w-[160px]">
                {user?.email || '—'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-text-secondary">
                {isAr ? 'الجنسية:' : 'Nationality:'}
              </span>
              <span className="font-semibold">{student.nationality || '—'}</span>
            </div>
          </div>
        </div>

        {/* Selected Enrollment Summary Card */}
        <div className="rounded-2xl border border-border-strong bg-surface-primary p-5 shadow-theme-xs space-y-3">
          <div className="flex items-center justify-between border-b border-border-light pb-3">
            <h3 className="text-sm font-bold text-text-primary flex items-center gap-2">
              <GraduationCap className="h-4 w-4 text-primary" />
              <span>{isAr ? 'القيد والتسكين الحالي' : 'Current Enrollment'}</span>
            </h3>
            <button
              type="button"
              onClick={() => onNavigateTab('placement')}
              className="text-xs text-primary hover:underline font-semibold flex items-center gap-1"
            >
              <span>{isAr ? 'إدارة' : 'Manage'}</span>
              <ChevronRight className="h-3 w-3 rtl:rotate-180" />
            </button>
          </div>

          <div className="space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-text-secondary">
                {isAr ? 'المرحلة الدراسية:' : 'Grade Level:'}
              </span>
              <span className="font-semibold">{gradeName || '—'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-text-secondary">
                {isAr ? 'الفصل:' : 'Section Class:'}
              </span>
              <span className="font-semibold text-primary">
                {className || (isAr ? 'غير مسكن' : 'Not assigned')}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-text-secondary">
                {isAr ? 'حالة التسكين:' : 'Placement:'}
              </span>
              <span
                className={`font-bold ${
                  placementStatus === 'assigned'
                    ? 'text-emerald-600'
                    : 'text-amber-600'
                }`}
              >
                {placementStatus === 'assigned'
                  ? isAr
                    ? 'مسكن في فصل'
                    : 'Assigned'
                  : isAr
                  ? 'بانتظار التسكين'
                  : 'Pending'}
              </span>
            </div>
          </div>
        </div>

        {/* Enrolled Siblings Auto-Discovery Card */}
        <FamilySiblingsCard
          siblings={intelligence?.siblings || []}
          isLoading={isIntelligenceLoading}
        />
      </div>

      {/* 5. Quick Navigation Sections */}
      <div className="rounded-2xl border border-border-strong bg-surface-primary p-5 shadow-theme-xs space-y-3">
        <h3 className="text-sm font-bold text-text-primary border-b border-border-light pb-3">
          {isAr ? 'أقسام وسجلات ملف الطالب 360' : 'Student 360 Dynamic Workspaces'}
        </h3>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 text-xs">
          <button
            type="button"
            onClick={() => onNavigateTab('timeline')}
            className="flex items-center justify-between p-3 rounded-xl border border-border-light hover:bg-surface-secondary transition-all text-left rtl:text-right group"
          >
            <span className="flex items-center gap-2.5 font-semibold text-text-primary">
              <History className="h-4 w-4 text-primary" />
              {isAr ? 'سجل النشاط الزمني الكامل' : 'Chronological Activity Stream'}
            </span>
            <ChevronRight className="h-4 w-4 text-text-secondary group-hover:text-primary rtl:rotate-180 transition-transform" />
          </button>

          <button
            type="button"
            onClick={() => onNavigateTab('attendance')}
            className="flex items-center justify-between p-3 rounded-xl border border-border-light hover:bg-surface-secondary transition-all text-left rtl:text-right group"
          >
            <span className="flex items-center gap-2.5 font-semibold text-text-primary">
              <Clock className="h-4 w-4 text-emerald-600" />
              {isAr ? 'سجل الحضور والغياب اليومي' : 'Attendance & Movement Log'}
            </span>
            <ChevronRight className="h-4 w-4 text-text-secondary group-hover:text-primary rtl:rotate-180 transition-transform" />
          </button>

          <button
            type="button"
            onClick={() => onNavigateTab('grades')}
            className="flex items-center justify-between p-3 rounded-xl border border-border-light hover:bg-surface-secondary transition-all text-left rtl:text-right group"
          >
            <span className="flex items-center gap-2.5 font-semibold text-text-primary">
              <BookOpen className="h-4 w-4 text-blue-600" />
              {isAr ? 'الدرجات ونتائج الاختبارات' : 'Grades & Assessment Matrix'}
            </span>
            <ChevronRight className="h-4 w-4 text-text-secondary group-hover:text-primary rtl:rotate-180 transition-transform" />
          </button>

          {canViewFees && (
            <button
              type="button"
              onClick={() => onNavigateTab('fees')}
              className="flex items-center justify-between p-3 rounded-xl border border-border-light hover:bg-surface-secondary transition-all text-left rtl:text-right group"
            >
              <span className="flex items-center gap-2.5 font-semibold text-text-primary">
                <CreditCard className="h-4 w-4 text-amber-600" />
                {isAr ? 'الحسابات والفواتير المدرسية' : 'Financial Invoices & Ledger'}
              </span>
              <ChevronRight className="h-4 w-4 text-text-secondary group-hover:text-primary rtl:rotate-180 transition-transform" />
            </button>
          )}

          <button
            type="button"
            onClick={() => onNavigateTab('guardians')}
            className="flex items-center justify-between p-3 rounded-xl border border-border-light hover:bg-surface-secondary transition-all text-left rtl:text-right group"
          >
            <span className="flex items-center gap-2.5 font-semibold text-text-primary">
              <Users className="h-4 w-4 text-purple-600" />
              {isAr ? 'أولياء الأمور وشجرة العائلة' : 'Guardians & Family Contacts'}
            </span>
            <ChevronRight className="h-4 w-4 text-text-secondary group-hover:text-primary rtl:rotate-180 transition-transform" />
          </button>

          <button
            type="button"
            onClick={() => onNavigateTab('health')}
            className="flex items-center justify-between p-3 rounded-xl border border-border-light hover:bg-surface-secondary transition-all text-left rtl:text-right group"
          >
            <span className="flex items-center gap-2.5 font-semibold text-text-primary">
              <HeartPulse className="h-4 w-4 text-rose-600" />
              {isAr ? 'الملف الطبي والتطعيمات' : 'Medical File & Health Flags'}
            </span>
            <ChevronRight className="h-4 w-4 text-text-secondary group-hover:text-primary rtl:rotate-180 transition-transform" />
          </button>
        </div>
      </div>
    </div>
  );
}

export default OverviewTab;
