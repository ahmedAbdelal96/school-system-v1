'use client';

import React, { useState, useMemo } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useLocale } from 'next-intl';
import {
  useStudent,
  useStudentProfile360,
  useStudentTimelineV2,
} from '@/lib/api/hooks/use-students';
import { useAllAcademicYears } from '@/lib/api/hooks/use-academic-years';
import { useStudentEnrollment } from '@/lib/api/hooks/use-student-placement';
import { useMe } from '@/lib/api/hooks/use-auth';
import { Student360Header } from './Student360Header';
import { Student360Tabs, Student360TabKey } from './Student360Tabs';
import { StudentPrintView } from './StudentPrintView';
import { PrintButton } from '@/features/printing';
import { useTranslations } from 'next-intl';

import OverviewTab from './tabs/OverviewTab';
import ProfileTab from './tabs/ProfileTab';
import AcademicEnrollmentTab from './tabs/AcademicEnrollmentTab';
import PlacementTab from './tabs/PlacementTab';
import AttendanceTab from './tabs/AttendanceTab';
import GradesExamsTab from './tabs/GradesExamsTab';
import FeesAccountTab from './tabs/FeesAccountTab';
import GuardiansFamilyTab from './tabs/GuardiansFamilyTab';
import HealthTab from './tabs/HealthTab';
import NotesTab from './tabs/NotesTab';
import TimelineTab from './tabs/TimelineTab';

interface Student360ShellProps {
  studentId: string;
}

const ADMIN_ROLES = ['Superadmin', 'ITSupport', 'Admin', 'Manager', 'SUPERADMIN', 'ADMIN', 'MANAGER', 'ITSUPPORT'];

export function Student360Shell({ studentId }: Student360ShellProps) {
  const locale = useLocale();
  const isAr = locale === 'ar';
  const tPrint = useTranslations('students.profile360');
  const router = useRouter();
  const searchParams = useSearchParams();

  // 1. Current User Permissions
  const { data: me } = useMe();
  const userRoles = me?.user?.roles || [];
  const rolesArray = Array.isArray(userRoles) ? userRoles : [userRoles];

  const canViewFees = rolesArray.some((r: string) =>
    [...ADMIN_ROLES, 'Accountant', 'ACCOUNTANT'].includes(r)
  );
  const canEditHealthProfile = rolesArray.some((r: string) =>
    [...ADMIN_ROLES, 'Nurse', 'NURSE'].includes(r)
  );

  // 2. Tab URL State Synchronization
  const currentTabParam = (searchParams.get('tab') as Student360TabKey) || 'overview';
  const activeTab = currentTabParam;

  const handleTabChange = (nextTab: Student360TabKey) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set('tab', nextTab);
    router.replace(`?${params.toString()}`, { scroll: false });
  };

  const handleSwitchStudent = (nextStudentId: string) => {
    const params = new URLSearchParams(searchParams.toString());
    const query = params.toString();
    router.push(`/admin/students/${nextStudentId}${query ? `?${query}` : ''}`);
  };

  // 3. Core Data Queries
  const studentQuery = useStudent(studentId);
  const yearsQuery = useAllAcademicYears();

  const student = studentQuery.data;
  const academicYears = useMemo(
    () => (yearsQuery.data?.data || []).filter((y) => y.status === 'active'),
    [yearsQuery.data]
  );

  // 4. Year scope: 'all' (whole history from day one) or one academic year.
  // It feeds the profile360 cards and the timeline; tabs that need a single
  // concrete year fall back to the current year while 'all' is selected.
  const [scopeYearId, setScopeYearId] = useState<string>('all');
  const [timelineDomain, setTimelineDomain] = useState('');

  const profileQuery = useStudentProfile360(
    studentId,
    scopeYearId === 'all' ? undefined : scopeYearId,
  );
  const profile = profileQuery.data;

  const currentYearId =
    profile?.years.find((year) => year.isCurrent)?.id || academicYears[0]?.id || '';
  const effectiveYearId = scopeYearId === 'all' ? currentYearId : scopeYearId;
  const selectedAcademicYear = academicYears.find((year) => year.id === effectiveYearId);

  // Selected-year enrollment query for Header & Overview
  const enrollmentQuery = useStudentEnrollment(studentId, effectiveYearId);
  const enrollment = enrollmentQuery.data || null;

  // Timeline v2 lives in the shell so loaded pages survive tab switches
  // and the one-click print can include exactly what was loaded.
  const timelineQuery = useStudentTimelineV2(studentId, {
    domain: timelineDomain || undefined,
    academicYearId: scopeYearId === 'all' ? undefined : scopeYearId,
  });
  const timelineItems = useMemo(
    () => timelineQuery.data?.pages.flatMap((page) => page.items) ?? [],
    [timelineQuery.data],
  );
  const timelineTotal = timelineQuery.data?.pages[0]?.total ?? 0;

  if (studentQuery.isLoading || yearsQuery.isLoading) {
    return (
      <div className="space-y-6 max-w-7xl mx-auto p-4 md:p-6">
        <div className="h-28 bg-surface-tertiary rounded-2xl animate-pulse" />
        <div className="h-12 bg-surface-tertiary rounded-xl animate-pulse" />
        <div className="h-64 bg-surface-tertiary rounded-2xl animate-pulse" />
      </div>
    );
  }

  if (studentQuery.isError || !student) {
    return (
      <div className="max-w-7xl mx-auto p-12 text-center text-text-secondary rounded-2xl border border-dashed border-border-strong bg-surface-primary">
        <p className="text-base font-bold text-red-600">
          {isAr ? 'عذرًا، لم يتم العثور على بيانات الطالب' : 'Student record not found'}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16 w-full max-w-full">
      <div className="space-y-6">
        {/* 1. Persistent Student 360 Header */}
        <Student360Header
          student={student}
          academicYears={academicYears}
          selectedYearId={scopeYearId}
          onYearChange={setScopeYearId}
          enrollment={enrollment}
          isEnrollmentLoading={enrollmentQuery.isLoading}
          onEditProfile={() => handleTabChange('profile')}
          profile={profile}
          onSwitchStudent={handleSwitchStudent}
          printAction={
            <PrintButton
              size="sm"
              label={tPrint('printFile')}
              title={tPrint('printTitle')}
              contextLines={[
                [
                  profile?.student.gradeName,
                  profile?.student.sectionName,
                  profile?.student.academicYearName,
                ]
                  .filter(Boolean)
                  .join(' • '),
              ]}
              overview={
                profile
                  ? [
                      {
                        label: tPrint('attendancePercent'),
                        value:
                          profile.cards.attendancePercent === null
                            ? '—'
                            : `${profile.cards.attendancePercent}%`,
                      },
                      {
                        label: tPrint('averagePercent'),
                        value:
                          profile.cards.averagePercent === null
                            ? '—'
                            : `${profile.cards.averagePercent}%`,
                      },
                      {
                        label: tPrint('overdueTotal'),
                        value: String(profile.cards.overdueTotal ?? '—'),
                      },
                    ]
                  : []
              }
              documentType="student-file"
              referenceId={studentId}
              sensitive
              showSignatures={false}
              shellVariant="minimal"
              disabled={!profile}
              content={
                <StudentPrintView profile={profile} timelineItems={timelineItems} />
              }
            />
          }
        />

        {/* 2. URL-based Navigation Tabs */}
        <Student360Tabs
          activeTab={activeTab}
          onTabChange={handleTabChange}
          canViewFees={canViewFees}
        />

        {/* 3. Lazy Tab View Switching */}
        <div className="pt-2">
          {activeTab === 'overview' && (
            <OverviewTab
              student={student}
              enrollment={enrollment}
              onNavigateTab={handleTabChange}
              canViewFees={canViewFees}
              profile={profile}
              isProfileLoading={profileQuery.isLoading}
              isProfileError={profileQuery.isError}
              onRetryProfile={() => void profileQuery.refetch()}
            />
          )}

          {activeTab === 'profile' && <ProfileTab student={student} />}

          {activeTab === 'academic' && (
            <AcademicEnrollmentTab student={student} academicYears={academicYears} />
          )}

          {activeTab === 'placement' && (
            <PlacementTab
              studentId={studentId}
            />
          )}

          {activeTab === 'attendance' && (
            <AttendanceTab
              studentId={studentId}
              selectedYearId={effectiveYearId}
              academicYearStartDate={selectedAcademicYear?.startDate}
              academicYearEndDate={selectedAcademicYear?.endDate}
            />
          )}

          {activeTab === 'grades' && (
            <GradesExamsTab
              studentId={studentId}
              selectedYearId={effectiveYearId}
              academicYearStartDate={selectedAcademicYear?.startDate}
              academicYearEndDate={selectedAcademicYear?.endDate}
            />
          )}

          {activeTab === 'fees' && (
            <FeesAccountTab
              studentId={studentId}
              selectedYearId={effectiveYearId}
              canViewFees={canViewFees}
            />
          )}

          {activeTab === 'guardians' && <GuardiansFamilyTab student={student} />}

          {activeTab === 'health' && (
            <HealthTab
              student={student}
              canManageHealth={canEditHealthProfile}
              healthProfile={profile?.healthProfile ?? null}
              healthProfileLoaded={!profileQuery.isLoading}
              canEditHealthProfile={canEditHealthProfile}
            />
          )}

          {activeTab === 'notes' && <NotesTab student={student} />}

          {activeTab === 'timeline' && (
            <TimelineTab
              items={timelineItems}
              total={timelineTotal}
              isLoading={timelineQuery.isLoading}
              isError={timelineQuery.isError}
              onRetry={() => void timelineQuery.refetch()}
              hasNextPage={Boolean(timelineQuery.hasNextPage)}
              isFetchingNextPage={timelineQuery.isFetchingNextPage}
              onLoadMore={() => void timelineQuery.fetchNextPage()}
              domain={timelineDomain}
              onDomainChange={setTimelineDomain}
              selectedYearId={scopeYearId}
              onYearChange={setScopeYearId}
              years={profile?.years ?? []}
            />
          )}
        </div>
      </div>
    </div>
  );
}

export default Student360Shell;
