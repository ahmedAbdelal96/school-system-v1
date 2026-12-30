'use client';

import React, { startTransition, useEffect, useMemo, useRef, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Loader2, ArrowLeft, AlertTriangle } from 'lucide-react';
import Select from '@/components/form/Select';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useAllAcademicYears } from '@/lib/api/hooks/use-academic-years';
import { useTeacherClasses, useTeacherClassStudents } from '@/lib/api/hooks/use-classes';
import { useMyTeacherSubjects } from '@/lib/api/hooks/use-teacher-subjects';
import { useMyCurrentLesson } from '@/lib/api/hooks/use-timetables';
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
  const [contextSource, setContextSource] = useState<'last-used' | 'today-lesson' | 'manual' | null>(null);
  const contextPrefilledRef = useRef(false);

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
  } = useAllAcademicYears();

  const { data: myLessonContext, isLoading: myLessonLoading } = useMyCurrentLesson();

  const classes = useMemo(() => classesData || [], [classesData]);
  const subjects = useMemo(() => subjectsData || [], [subjectsData]);
  const academicYears = academicYearsData?.data || [];

  // Never silently open on the first class/subject (wrong-class entry
  // risk): open on the last class/subject used on this device, else
  // today's lesson, else ask the teacher to choose.
  useEffect(() => {
    if (contextPrefilledRef.current) return;
    if (classesLoading || subjectsLoading || myLessonLoading) return;
    contextPrefilledRef.current = true;

    try {
      const raw = window.localStorage.getItem('grades-entry-last');
      const last = raw ? (JSON.parse(raw) as { classId?: string; subjectId?: string }) : null;
      const lastClassOk = last?.classId && classes.some((item) => item.id === last.classId);
      const lastSubjectOk =
        last?.subjectId &&
        subjects.some((item) => (item.subjects?.id || item.subjectId) === last.subjectId);
      if (lastClassOk && lastSubjectOk) {
        startTransition(() => {
          setSelectedClassId(last.classId as string);
          setSelectedSubjectId(last.subjectId as string);
          setContextSource('last-used');
        });
        return;
      }
    } catch {
      // Local remembering is a convenience only.
    }

    const lesson = myLessonContext?.lesson;
    const lessonClassOk = lesson?.classId && classes.some((item) => item.id === lesson.classId);
    const lessonSubjectOk =
      lesson?.subjectId &&
      subjects.some((item) => (item.subjects?.id || item.subjectId) === lesson.subjectId);
    if (lessonClassOk && lessonSubjectOk) {
      startTransition(() => {
        setSelectedClassId(lesson.classId as string);
        setSelectedSubjectId(lesson.subjectId as string);
        setContextSource('today-lesson');
      });
    }
  }, [classes, subjects, classesLoading, subjectsLoading, myLessonLoading, myLessonContext]);

  useEffect(() => {
    if (!selectedClassId || !selectedSubjectId) return;
    try {
      window.localStorage.setItem(
        'grades-entry-last',
        JSON.stringify({ classId: selectedClassId, subjectId: selectedSubjectId }),
      );
    } catch {
      // Local remembering is a convenience only.
    }
  }, [selectedClassId, selectedSubjectId]);

  const activeClassId = selectedClassId;
  const activeSubjectId = selectedSubjectId;
  const activeAcademicYearId =
    selectedAcademicYearId ||
    academicYears.find((year) => ['active', 'current'].includes(String(year.status || '').toLowerCase()))?.id ||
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
              onChange={(value) => { setSelectedClassId(value); setContextSource('manual'); }}
              placeholder={t('placeholders.selectClass')}
              options={classOptions}
            />
            <Select
              label={t('fields.subject')}
              value={activeSubjectId}
              onChange={(value) => { setSelectedSubjectId(value); setContextSource('manual'); }}
              placeholder={t('placeholders.selectSubject')}
              options={subjectOptions}
            />
          </div>
        </CardContent>
      </Card>

      {activeClassId && activeSubjectId ? (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-2xl border border-warning-300 bg-warning-50 px-4 py-3 text-warning-900"
        >
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
          <div className="text-sm">
            <p className="font-semibold">
              {t('matrix.contextBanner', {
                className:
                  classOptions.find((option) => option.value === activeClassId)?.label ?? '',
                subjectName:
                  subjectOptions.find((option) => option.value === activeSubjectId)?.label ?? '',
                yearName:
                  academicYearOptions.find((option) => option.value === activeAcademicYearId)?.label ?? '',
              })}
            </p>
            <p className="text-warning-800">
              {contextSource === 'last-used'
                ? t('matrix.contextLastUsed')
                : contextSource === 'today-lesson'
                  ? t('matrix.contextTodayLesson')
                  : t('matrix.contextCheck')}
            </p>
          </div>
        </div>
      ) : null}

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
