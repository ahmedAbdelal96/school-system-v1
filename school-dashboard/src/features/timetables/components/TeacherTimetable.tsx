'use client';

import React, { useState } from 'react';
import { useTranslations, useLocale } from 'next-intl';
import { LessonBoard } from './LessonBoard';
import Button from '@/components/ui/button/Button';
import { useTeacherTimetable } from '@/lib/api/hooks/use-timetables';
import { useTeacherList } from '@/lib/api/hooks/use-teachers';
import { useMe } from '@/lib/api/hooks/use-auth';
import { useAcademicYearList } from '@/lib/api/hooks/use-academic-years';
import { useAcademicTerms } from '@/lib/api/hooks/use-academic-terms';
import Select from '@/components/form/Select';
import { Loader2, Calendar } from 'lucide-react';

export function TeacherTimetable() {
  const t = useTranslations('timetables');
  const locale = useLocale();
  const isRTL = locale === 'ar';
  const { data: me } = useMe();
  
  const [selectedTeacherId, setSelectedTeacherId] = useState<string>('');
  const [selectedAcademicYearId, setSelectedAcademicYearId] = useState<string>('');
  const [selectedTermId, setSelectedTermId] = useState<string>('');

  // Fetch teachers
  const { data: teachersData, isLoading: isLoadingTeachers } = useTeacherList({
    schoolId: me?.user?.schoolId,
    limit: 100,
  } as any);

  // Fetch academic years
  const { data: academicYearsData } = useAcademicYearList({
    schoolId: me?.user?.schoolId,
    limit: 10,
  } as any);

  // Fetch academic terms when academic year changes
  const { data: termsData } = useAcademicTerms(selectedAcademicYearId);

  // Fetch timetable data
  const { data: timetableData, isLoading: isLoadingTimetable, isError: isTimetableError, refetch: refetchTimetable } = useTeacherTimetable(
    selectedTeacherId,
    selectedAcademicYearId,
    selectedTermId
  );

  const teacherOptions = [
    { value: '', label: t('filters.selectTeacher') },
    ...(teachersData?.data?.map((teacher) => ({
      value: teacher.userId,
      label: isRTL && teacher.users?.nameAr ? teacher.users.nameAr : (teacher.users?.fullName || 'Teacher'),
    })) || []),
  ];

  const academicYearOptions = [
    { value: '', label: t('filters.academicYear') },
    ...(academicYearsData?.data?.map((ay) => ({
      value: ay.id,
      label: isRTL && ay.nameAr ? ay.nameAr : ay.name,
    })) || []),
  ];

  const termOptions = [
    { value: '', label: t('filters.term') },
    ...(termsData?.map((term: any) => ({
      value: term.id,
      label: isRTL && term.nameAr ? term.nameAr : term.name,
    })) || []),
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row gap-4">
        <div className="w-full md:w-72">
          <Select
            options={teacherOptions}
            onChange={setSelectedTeacherId}
            value={selectedTeacherId}
            placeholder={t('filters.selectTeacher')}
          />
        </div>
        <div className="w-full md:w-72">
          <Select
            options={academicYearOptions}
            onChange={(val) => {
              setSelectedAcademicYearId(val);
              setSelectedTermId(''); // Reset term when year changes
            }}
            value={selectedAcademicYearId}
            placeholder={t('filters.academicYear')}
          />
        </div>
        <div className="w-full md:w-72">
          <Select
            options={termOptions}
            onChange={setSelectedTermId}
            value={selectedTermId}
            placeholder={t('filters.term')}
            disabled={!selectedAcademicYearId}
          />
        </div>
      </div>

      {isLoadingTimetable ? (
        <div className="flex flex-col items-center justify-center p-20 gap-4">
          <Loader2 className="w-10 h-10 animate-spin text-primary" />
          <p className="text-text-secondary">{t('form.loading')}</p>
        </div>
      ) : isTimetableError ? (
        <div className="flex flex-col items-center justify-center gap-4 rounded-xl border border-error-300 bg-error-50 p-16 text-center dark:border-error-700 dark:bg-error-950">
          <p className="text-sm font-medium text-error-800 dark:text-error-100">{t('board.loadError')}</p>
          <Button variant="outline" onClick={() => refetchTimetable()}>
            {t('actions.retry')}
          </Button>
        </div>
      ) : selectedTeacherId ? (
        <LessonBoard data={timetableData || []} type="teacher" schoolId={me?.user?.schoolId} />
      ) : (
        <div className="flex flex-col items-center justify-center p-20 bg-surface-secondary rounded-xl border border-dashed border-border-light text-text-muted gap-4">
          <Calendar className="w-16 h-16 opacity-20" />
          <p>{t('filters.selectTeacher')}</p>
        </div>
      )}
    </div>
  );
}
