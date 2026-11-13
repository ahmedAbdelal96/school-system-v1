'use client';

import React, { useMemo, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Loader2, ArrowLeft } from 'lucide-react';
import Select from '@/components/form/Select';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useAcademicYearList } from '@/lib/api/hooks/use-academic-years';
import { useTeacherClasses, useTeacherClassStudents } from '@/lib/api/hooks/use-classes';
import { useMyTeacherSubjects } from '@/lib/api/hooks/use-teacher-subjects';
import {
  useTeacherGradesList,
  useBulkCreateTeacherGrades,
} from '@/lib/api/hooks/use-grades';
import { LightningGradebookMatrix } from '@/features/grades/components/LightningGradebookMatrix';
import type { TeacherCreateGradeDto } from '@/types/grades';

export default function TeacherGradeEntryPage() {
  const t = useTranslations('grades');
  const params = useParams();
  const router = useRouter();
  const locale = params.locale as string;

  const [selectedClassId, setSelectedClassId] = useState('');
  const [selectedSubjectId, setSelectedSubjectId] = useState('');
  const [selectedAcademicYearId, setSelectedAcademicYearId] = useState('');

  const {
    data: classesData,
    isLoading: classesLoading,
    isError: classesError,
  } = useTeacherClasses();
  const {
    data: subjectsData,
    isLoading: subjectsLoading,
    isError: subjectsError,
  } = useMyTeacherSubjects();
  const {
    data: academicYearsData,
    isLoading: academicYearsLoading,
    isError: academicYearsError,
  } = useAcademicYearList({
    page: 1,
    limit: 100,
  });

  const classes = classesData || [];
  const subjects = subjectsData || [];
  const academicYears = academicYearsData?.data || [];

  const activeClassId = selectedClassId || classes[0]?.id || '';
  const activeSubjectId =
    selectedSubjectId || subjects[0]?.subjects?.id || subjects[0]?.subjectId || '';
  const activeAcademicYearId =
    selectedAcademicYearId ||
    academicYears.find((year) => ['active', 'current'].includes(String(year.status || '').toLowerCase()))?.id ||
    academicYears[0]?.id ||
    '';

  const {
    data: studentsData,
    isLoading: studentsLoading,
    isError: studentsError,
  } = useTeacherClassStudents(activeClassId, {
    enabled: Boolean(activeClassId),
  });

  const {
    data: existingGradesData,
    isLoading: existingGradesLoading,
    isError: existingGradesError,
    refetch: refetchExistingGrades,
  } = useTeacherGradesList(
    {
      page: 1,
      limit: 500,
      classId: activeClassId || undefined,
      subjectId: activeSubjectId || undefined,
      academicYearId: activeAcademicYearId || undefined,
      sortBy: 'createdAt',
      sortOrder: 'desc',
    },
    {
      enabled: Boolean(activeClassId && activeSubjectId && activeAcademicYearId),
    },
  );

  const students = studentsData?.data || [];
  const existingGrades = existingGradesData?.data || [];

  const bulkCreateMutation = useBulkCreateTeacherGrades();

  const handleSaveGrades = async (payload: TeacherCreateGradeDto[]) => {
    if (!payload.length) {
      return;
    }

    const result = await bulkCreateMutation.mutateAsync(payload);
    if (result.data?.failed && result.data.failed > 0) {
      return;
    }

    await refetchExistingGrades();
  };

  const classOptions = classes.map((item) => ({
    value: item.id,
    label: locale === 'ar' ? item.nameAr || item.name : item.name,
  }));

  const subjectOptions = subjects.map((item) => ({
    value: item.subjects?.id || item.subjectId,
    label:
      locale === 'ar'
        ? item.subjects?.nameAr || item.subjects?.name || ''
        : item.subjects?.name || '',
  }));

  const academicYearOptions = academicYears.map((year) => ({
    value: year.id,
    label: locale === 'ar' ? year.nameAr || year.name : year.name,
  }));

  const loadingContext = classesLoading || subjectsLoading || academicYearsLoading;
  const contextError = classesError || subjectsError || academicYearsError || studentsError || existingGradesError;
  const readyToLoadRoster = Boolean(activeClassId && activeSubjectId && activeAcademicYearId);

  return (
    <div className="space-y-6">
      <div className="page-header flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-text-primary">{t('matrix.title')}</h1>
          <p className="mt-1 text-sm text-text-secondary">{t('matrix.subtitle')}</p>
        </div>

        <Button variant="outline" onClick={() => router.push(`/${locale}/teacher/grades`)}>
          <ArrowLeft className="mr-2 h-4 w-4 rtl:rotate-180" />
          {t('actions.cancel')}
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{t('workspace.recordsTitle')}</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 sm:grid-cols-3">
            <Select
              label={t('fields.academicYear')}
              value={activeAcademicYearId}
              onChange={(value) => setSelectedAcademicYearId(value)}
              placeholder={t('placeholders.selectAcademicYear')}
              options={academicYearOptions}
            />
            <Select
              label={t('fields.class')}
              value={activeClassId}
              onChange={(value) => setSelectedClassId(value)}
              placeholder={t('placeholders.selectClass')}
              options={classOptions}
            />
            <Select
              label={t('fields.subject')}
              value={activeSubjectId}
              onChange={(value) => setSelectedSubjectId(value)}
              placeholder={t('placeholders.selectSubject')}
              options={subjectOptions}
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-6">
          {loadingContext ? (
            <div className="flex h-48 items-center justify-center">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
          ) : contextError ? (
            <div className="rounded-2xl border border-danger/20 bg-danger/5 p-4 text-sm text-danger-700">
              {t('messages.loadError')}
            </div>
          ) : !readyToLoadRoster ? (
            <p className="text-sm text-text-muted">{t('messages.selectClassAndSubject')}</p>
          ) : (
            <LightningGradebookMatrix
              students={students}
              subjectId={activeSubjectId}
              classId={activeClassId}
              academicYearId={activeAcademicYearId}
              existingGrades={existingGrades}
              onSave={handleSaveGrades}
              loading={studentsLoading || existingGradesLoading || bulkCreateMutation.isPending}
              locale={locale}
            />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
