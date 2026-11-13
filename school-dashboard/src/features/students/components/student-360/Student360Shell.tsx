'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useLocale } from 'next-intl';
import { useStudent } from '@/lib/api/hooks/use-students';
import { useAcademicYearList } from '@/lib/api/hooks/use-academic-years';
import { useStudentEnrollment } from '@/lib/api/hooks/use-student-placement';
import { useMe } from '@/lib/api/hooks/use-auth';
import { Student360Header } from './Student360Header';
import { Student360Tabs, Student360TabKey } from './Student360Tabs';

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

export function Student360Shell({ studentId }: Student360ShellProps) {
  const locale = useLocale();
  const isAr = locale === 'ar';
  const router = useRouter();
  const searchParams = useSearchParams();

  // 1. Current User Permissions
  const { data: me } = useMe();
  const userRoles = me?.user?.roles || [];
  const rolesArray = Array.isArray(userRoles) ? userRoles : [userRoles];

  const canViewFees = rolesArray.some((r: string) =>
    ['Superadmin', 'ITSupport', 'Admin', 'Accountant', 'Manager', 'SUPERADMIN', 'ADMIN', 'ACCOUNTANT'].includes(r)
  );

  // 2. Tab URL State Synchronization
  const currentTabParam = (searchParams.get('tab') as Student360TabKey) || 'overview';
  const activeTab = currentTabParam;

  const handleTabChange = (nextTab: Student360TabKey) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set('tab', nextTab);
    router.replace(`?${params.toString()}`, { scroll: false });
  };

  // 3. Core Data Queries
  const studentQuery = useStudent(studentId);
  const yearsQuery = useAcademicYearList({ page: 1, limit: 100 });

  const student = studentQuery.data;
  const academicYears = useMemo(
    () => (yearsQuery.data?.data || []).filter((y) => y.status === 'active'),
    [yearsQuery.data]
  );

  // Academic Year Context State
  const [selectedYearId, setSelectedYearId] = useState<string>('');

  const effectiveYearId = selectedYearId || academicYears[0]?.id || '';
  const selectedAcademicYear = academicYears.find((year) => year.id === effectiveYearId);

  // Selected-year enrollment query for Header & Overview
  const enrollmentQuery = useStudentEnrollment(studentId, effectiveYearId);
  const enrollment = enrollmentQuery.data || null;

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
      {/* 1. Persistent Student 360 Header */}
      <Student360Header
        student={student}
        academicYears={academicYears}
        selectedYearId={effectiveYearId}
        onYearChange={setSelectedYearId}
        enrollment={enrollment}
        isEnrollmentLoading={enrollmentQuery.isLoading}
        onEditProfile={() => handleTabChange('profile')}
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

        {activeTab === 'health' && <HealthTab student={student} />}

        {activeTab === 'notes' && <NotesTab student={student} />}

        {activeTab === 'timeline' && <TimelineTab studentId={studentId} />}
      </div>
    </div>
  );
}

export default Student360Shell;
