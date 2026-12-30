'use client';

import React, { useCallback } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Calendar, Edit3, Phone, Printer } from 'lucide-react';
import Button from '@/components/ui/button/Button';
import NativeSelect from '@/components/ui/native-select';
import AsyncFilterCombobox from '@/components/form/AsyncFilterCombobox';
import { searchStudentOptions } from '@/lib/api/entity-lookups';
import { Student } from '@/types/students';
import { AcademicYear } from '@/types/academic-years';
import type { StudentProfile360 } from '@/types/student-profile';
import { StudentEnrollmentDetails } from '@/lib/api/student-placement';
import PlacementStatusBadge from '../placement/PlacementStatusBadge';

interface Student360HeaderProps {
  student: Student;
  academicYears: AcademicYear[];
  /** 'all' for the whole history, otherwise an academic year id */
  selectedYearId: string;
  onYearChange: (yearId: string) => void;
  enrollment: StudentEnrollmentDetails | null;
  isEnrollmentLoading?: boolean;
  onEditProfile?: () => void;
  canEditProfile?: boolean;
  /** Day-one profile facts (admission date, years, parent, section) */
  profile?: StudentProfile360;
  onSwitchStudent: (studentId: string) => void;
  onPrint: () => void;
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
  profile,
  onSwitchStudent,
  onPrint,
}: Student360HeaderProps) {
  const locale = useLocale();
  const isAr = locale === 'ar';
  const t = useTranslations('students.profile360');

  const loadStudentOptions = useCallback(
    (search: string) => searchStudentOptions(search, isAr),
    [isAr],
  );

  const user = student.users;
  const profileStudent = profile?.student;
  const fullName =
    (isAr && (profileStudent?.nameAr || user?.nameAr)) ||
    profileStudent?.name ||
    user?.fullName ||
    'Student';
  const photoUrl = profileStudent?.photoUrl || user?.avatar;

  // Derive academic context from selected-year enrollment, with the
  // profile360 header facts as the always-available fallback.
  const hasEnrollment = Boolean(enrollment);
  const gradeName =
    (isAr && enrollment?.gradeLevels?.nameAr ? enrollment.gradeLevels.nameAr : enrollment?.gradeLevels?.name) ||
    profileStudent?.gradeName ||
    undefined;
  const className = enrollment?.classes?.name || profileStudent?.sectionName || undefined;
  const studentStatus = String(profileStudent?.status || student.status || '').toUpperCase();
  const studentStatusLabel = isAr
    ? ({ ACTIVE: 'نشط', INACTIVE: 'غير نشط', SUSPENDED: 'موقوف', WITHDRAWN: 'منسحب' } as Record<string, string>)[studentStatus] || student.status
    : profileStudent?.status || student.status;

  const admissionDate = profileStudent?.admissionDate
    ? new Date(profileStudent.admissionDate).toLocaleDateString(isAr ? 'ar-EG' : 'en-US', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })
    : null;

  // Year scope: whole history + every year the student was in school
  // (from profile360), falling back to the active years list.
  const yearOptions =
    profile && profile.years.length > 0
      ? profile.years.map((year) => ({ id: year.id, label: year.name }))
      : academicYears.map((year) => ({ id: year.id, label: isAr && year.nameAr ? year.nameAr : year.name }));

  return (
    <div className="rounded-2xl border border-border-strong bg-surface-primary p-5 md:p-6 shadow-theme-xs space-y-4">
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        {/* Avatar & Identity Details */}
        <div className="flex items-center gap-4">
          <div className="relative flex h-16 w-16 md:h-20 md:w-20 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary font-bold text-xl md:text-2xl border border-primary/20">
            {photoUrl ? (
              <img src={photoUrl} alt={fullName} className="h-full w-full rounded-2xl object-cover" />
            ) : (
              fullName.slice(0, 2).toUpperCase()
            )}
            <span
              className={`absolute -bottom-1 -right-1 h-4 w-4 rounded-full border-2 border-surface-primary ${
                studentStatus === 'ACTIVE' ? 'bg-emerald-500' : 'bg-gray-400'
              }`}
            />
          </div>

          <div className="space-y-1">
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="text-xl md:text-2xl font-bold text-text-primary tracking-tight">{fullName}</h1>

              <span className="rounded-full bg-surface-tertiary px-3 py-1 text-xs font-semibold text-text-secondary border border-border-light">
                {isAr ? 'كود الطالب' : 'Student code'}: <bdi>{profileStudent?.code || student.studentCode}</bdi>
              </span>

              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                  studentStatus === 'ACTIVE'
                    ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400'
                    : 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300'
                }`}
              >
                {studentStatusLabel}
              </span>
            </div>

            {/* Grade, section, and how long the student has been at school */}
            <div className="flex items-center gap-2 text-xs text-text-secondary flex-wrap pt-0.5">
              {isEnrollmentLoading && !profile ? (
                <div className="h-5 w-32 bg-surface-tertiary rounded animate-pulse" />
              ) : !hasEnrollment && !className && !gradeName ? (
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

              {admissionDate && (
                <span className="font-medium">
                  {t('inSchoolSince', { date: admissionDate })}
                  {profile?.yearsInSchool !== null && profile?.yearsInSchool !== undefined
                    ? ` • ${t('yearsInSchool', { count: profile.yearsInSchool })}`
                    : ''}
                </span>
              )}

              {profileStudent?.parentName && (
                <span className="flex items-center gap-1 font-medium">
                  {t('parent')}: {profileStudent.parentName}
                  {profileStudent.parentPhone ? (
                    <a
                      href={`tel:${profileStudent.parentPhone}`}
                      className="flex items-center gap-1 font-semibold text-primary hover:underline"
                    >
                      <Phone className="h-3 w-3" aria-hidden />
                      <bdi>{profileStudent.parentPhone}</bdi>
                    </a>
                  ) : null}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Switch student, year scope, print, edit */}
        <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
          <div className="w-full sm:w-64">
            <AsyncFilterCombobox
              value=""
              placeholder={t('switchPlaceholder')}
              searchPlaceholder={t('switchStudent')}
              allowClear={false}
              loadOptions={loadStudentOptions}
              onChange={(studentId) => {
                if (studentId && studentId !== student.id) onSwitchStudent(studentId);
              }}
            />
          </div>

          <div className="flex items-center gap-2 text-xs">
            <Calendar className="h-4 w-4 text-primary shrink-0" aria-hidden />
            <NativeSelect
              aria-label={t('scopeLabel')}
              value={selectedYearId}
              onChange={(e) => onYearChange(e.target.value)}
              className="h-10 text-xs font-semibold w-40"
            >
              <option value="all">{t('allHistory')}</option>
              {yearOptions.map((year) => (
                <option key={year.id} value={year.id}>
                  {year.label}
                </option>
              ))}
            </NativeSelect>
          </div>

          <Button variant="outline" size="sm" onClick={onPrint} startIcon={<Printer className="h-3.5 w-3.5" />}>
            {t('printFile')}
          </Button>

          {canEditProfile && onEditProfile && (
            <Button variant="outline" size="sm" onClick={onEditProfile} startIcon={<Edit3 className="h-3.5 w-3.5" />}>
              {isAr ? 'تعديل البيانات' : 'Edit Profile'}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

export default Student360Header;
