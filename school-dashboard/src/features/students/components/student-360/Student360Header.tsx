'use client';

import React, { useState } from 'react';
import { useLocale } from 'next-intl';
import { User, Calendar, Edit3, ShieldAlert, CheckCircle2, Clock, AlertTriangle } from 'lucide-react';
import Button from '@/components/ui/button/Button';
import NativeSelect from '@/components/ui/native-select';
import { Student } from '@/types/students';
import { AcademicYear } from '@/types/academic-years';
import { StudentEnrollmentDetails } from '@/lib/api/student-placement';
import PlacementStatusBadge from '../placement/PlacementStatusBadge';

interface Student360HeaderProps {
  student: Student;
  academicYears: AcademicYear[];
  selectedYearId: string;
  onYearChange: (yearId: string) => void;
  enrollment: StudentEnrollmentDetails | null;
  isEnrollmentLoading?: boolean;
  onEditProfile?: () => void;
  canEditProfile?: boolean;
}

export function Student360Header({
  student,
  academicYears,
  selectedYearId,
  onYearChange,
  enrollment,
  isEnrollmentLoading = false,
  onEditProfile,
  canEditProfile = true,
}: Student360HeaderProps) {
  const locale = useLocale();
  const isAr = locale === 'ar';

  const user = student.users;
  const fullName = isAr && user?.nameAr ? user.nameAr : user?.fullName || 'Student';
  const admissionNo = student.admissionNumber || student.id.slice(0, 8);

  // Derive academic context from selected-year enrollment
  const hasEnrollment = Boolean(enrollment);
  const gradeName = isAr && enrollment?.gradeLevels?.nameAr ? enrollment.gradeLevels.nameAr : enrollment?.gradeLevels?.name;
  const className = enrollment?.classes?.name;
  const placementStatus = enrollment?.placementStatus || 'pending';
  const studentStatus = String(student.status || '').toUpperCase();
  const studentStatusLabel = isAr
    ? ({ ACTIVE: 'نشط', INACTIVE: 'غير نشط', SUSPENDED: 'موقوف', WITHDRAWN: 'منسحب' } as Record<string, string>)[studentStatus] || student.status
    : student.status;

  return (
    <div className="rounded-2xl border border-border-strong bg-surface-primary p-5 md:p-6 shadow-theme-xs space-y-4">
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        {/* Left: Avatar & Identity Details */}
        <div className="flex items-center gap-4">
          <div className="relative flex h-16 w-16 md:h-20 md:w-20 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary font-bold text-xl md:text-2xl border border-primary/20">
            {user?.avatar ? (
              <img
                src={user.avatar}
                alt={fullName}
                className="h-full w-full rounded-2xl object-cover"
              />
            ) : (
              fullName.slice(0, 2).toUpperCase()
            )}
            <span
              className={`absolute -bottom-1 -right-1 h-4 w-4 rounded-full border-2 border-surface-primary ${
                String(student.status).toUpperCase() === 'ACTIVE'
                  ? 'bg-emerald-500'
                  : 'bg-gray-400'
              }`}
            />
          </div>

          <div className="space-y-1">
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="text-xl md:text-2xl font-bold text-text-primary tracking-tight">
                {fullName}
              </h1>

              <span className="rounded-full bg-surface-tertiary px-3 py-1 text-xs font-semibold text-text-secondary border border-border-light">
                #{admissionNo}
              </span>

              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                  String(student.status).toUpperCase() === 'ACTIVE'
                    ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400'
                    : 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300'
                }`}
              >
                {studentStatusLabel}
              </span>
            </div>

            {/* Academic Enrollment & Placement Status Badge */}
            <div className="flex items-center gap-2 text-xs text-text-secondary flex-wrap pt-0.5">
              {isEnrollmentLoading ? (
                <div className="h-5 w-32 bg-surface-tertiary rounded animate-pulse" />
              ) : !hasEnrollment ? (
                <span className="rounded-full bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300 px-2.5 py-0.5 font-medium">
                  {isAr ? 'غير مسجل في هذا العام' : 'Not Enrolled in Selected Year'}
                </span>
              ) : (
                <>
                  <span className="font-semibold text-text-primary">
                    {gradeName || (isAr ? 'مرحلة غير محددة' : 'Unspecified Grade')}
                  </span>
                  {className ? (
                    <span className="rounded-full bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 px-2.5 py-0.5 font-bold">
                      {isAr ? `فصل: ${className}` : `Section: ${className}`}
                    </span>
                  ) : (
                    <PlacementStatusBadge status="pending" />
                  )}
                </>
              )}
            </div>
          </div>
        </div>

        {/* Right: Academic Year Context Selector & Edit Action */}
        <div className="flex items-center gap-3 w-full md:w-auto justify-between md:justify-end">
          <div className="flex items-center gap-2 text-xs">
            <Calendar className="h-4 w-4 text-primary shrink-0" />
            <NativeSelect
              value={selectedYearId}
              onChange={(e) => onYearChange(e.target.value)}
              className="h-10 text-xs font-semibold w-40"
            >
              {academicYears.map((y) => (
                <option key={y.id} value={y.id}>
                  {isAr && y.nameAr ? y.nameAr : y.name}
                </option>
              ))}
            </NativeSelect>
          </div>

          {canEditProfile && onEditProfile && (
            <Button
              variant="outline"
              size="sm"
              onClick={onEditProfile}
              startIcon={<Edit3 className="h-3.5 w-3.5" />}
            >
              {isAr ? 'تعديل البيانات' : 'Edit Profile'}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

export default Student360Header;
