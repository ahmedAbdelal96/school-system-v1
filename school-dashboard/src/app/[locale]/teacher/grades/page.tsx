'use client';

import React, { useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import { useParams, useRouter } from 'next/navigation';
import { Loader2, Plus } from 'lucide-react';
import Select from '@/components/form/Select';
import Input from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useAcademicYearList } from '@/lib/api/hooks/use-academic-years';
import { useTeacherClasses } from '@/lib/api/hooks/use-classes';
import { useMyTeacherSubjects } from '@/lib/api/hooks/use-teacher-subjects';
import { useTeacherGradesList, useTeacherGradeStatistics } from '@/lib/api/hooks/use-grades';
import GradeRecordsTable from '@/features/grades/components/GradeRecordsTable';
import type { GradeQueryDto } from '@/types/grades';

const gradeTypeOptions = ['Exam', 'Midterm', 'Quiz', 'Homework', 'Project', 'Participation'];

export default function TeacherGradebookPage() {
  const t = useTranslations('grades');
  const params = useParams();
  const router = useRouter();
  const locale = params.locale as string;

  const [selectedClassId, setSelectedClassId] = useState('');
  const [selectedSubjectId, setSelectedSubjectId] = useState('');
  const [selectedAcademicYearId, setSelectedAcademicYearId] = useState('');
  const [gradeType, setGradeType] = useState('Exam');
  const [statusFilter, setStatusFilter] = useState<'all' | 'draft' | 'pending_approval' | 'approved' | 'published' | 'rejected'>('all');
  const [lockFilter, setLockFilter] = useState<'all' | 'locked' | 'unlocked'>('all');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<'createdAt' | 'score' | 'gradeType' | 'studentName'>('createdAt');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);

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

  const activeAcademicYearId =
    selectedAcademicYearId ||
    academicYears.find((year) => ['active', 'current'].includes(String(year.status || '').toLowerCase()))?.id ||
    academicYears[0]?.id ||
    '';

  const queryParams: GradeQueryDto = useMemo(
    () => ({
      page,
      limit,
      search: search || undefined,
      classId: selectedClassId || undefined,
      subjectId: selectedSubjectId || undefined,
      academicYearId: activeAcademicYearId || undefined,
      gradeType: gradeType || undefined,
      status: statusFilter === 'all' ? undefined : statusFilter,
      isLocked: lockFilter === 'all' ? undefined : lockFilter === 'locked',
      sortBy,
      sortOrder,
    }),
    [
      page,
      limit,
      search,
      selectedClassId,
      selectedSubjectId,
      activeAcademicYearId,
      gradeType,
      statusFilter,
      lockFilter,
      sortBy,
      sortOrder,
    ],
  );

  const statisticsParams = useMemo(
    () => ({
      classId: selectedClassId || undefined,
      subjectId: selectedSubjectId || undefined,
      academicYearId: activeAcademicYearId || undefined,
      search: search || undefined,
      gradeType: gradeType || undefined,
      status: statusFilter === 'all' ? undefined : statusFilter,
      isLocked: lockFilter === 'all' ? undefined : lockFilter === 'locked',
    }),
    [
      selectedClassId,
      selectedSubjectId,
      activeAcademicYearId,
      search,
      gradeType,
      statusFilter,
      lockFilter,
    ],
  );

  const {
    data: gradeListData,
    isLoading: gradesLoading,
    isError: gradesError,
  } = useTeacherGradesList(queryParams);
  const {
    data: statisticsData,
    isLoading: statisticsLoading,
    isError: statisticsError,
  } = useTeacherGradeStatistics(statisticsParams);

  const grades = gradeListData?.data || [];
  const pagination = {
    page: gradeListData?.page || page,
    limit: gradeListData?.limit || limit,
    total: gradeListData?.total || 0,
    totalPages: gradeListData?.totalPages || 1,
  };

  const contextLoading = classesLoading || subjectsLoading || academicYearsLoading || statisticsLoading;
  const contextError = classesError || subjectsError || academicYearsError || gradesError || statisticsError;
  const totalTeacherGrades = statisticsData?.totalGrades ?? 0;
  const hasVisibleData = grades.length > 0 || totalTeacherGrades > 0;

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

  const resetFilters = () => {
    setSearch('');
    setSelectedClassId('');
    setSelectedSubjectId('');
    setStatusFilter('all');
    setLockFilter('all');
    setGradeType('Exam');
    setSortBy('createdAt');
    setSortOrder('desc');
    setPage(1);
  };

  return (
    <div className="space-y-6">
      <div className="page-header flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-text-primary">{t('titles.gradebook')}</h1>
          <p className="mt-1 text-sm text-text-secondary">{t('workspace.gradebookDescription')}</p>
        </div>

        <Button onClick={() => router.push(`/${locale}/teacher/grades/entry`)}>
          <Plus className="mr-2 h-4 w-4" />
          {t('actions.bulkEntry')}
        </Button>
      </div>

      <section className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-text-secondary">{t('stats.totalGrades')}</p>
            <p className="mt-2 text-2xl font-bold text-text-primary">
              {contextLoading ? '...' : totalTeacherGrades}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-text-secondary">{t('stats.averageScore')}</p>
            <p className="mt-2 text-2xl font-bold text-text-primary">
              {contextLoading ? '...' : statisticsData ? statisticsData.averageScore.toFixed(2) : '0.00'}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-text-secondary">{t('stats.averageGPA')}</p>
            <p className="mt-2 text-2xl font-bold text-text-primary">
              {contextLoading ? '...' : statisticsData ? statisticsData.averageGPA.toFixed(2) : '0.00'}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-text-secondary">{t('workspace.createdAt')}</p>
            <p className="mt-2 text-sm text-text-primary">
              {hasVisibleData ? t('workspace.recordsTitle') : t('messages.noGradesFound')}
            </p>
          </CardContent>
        </Card>
      </section>

      <section className="rounded-2xl border border-border-light bg-surface-primary p-5">
        <div className="grid gap-3 xl:grid-cols-5">
          <div className="form-field">
            <label className="form-label">{t('workspace.search')}</label>
            <Input
              value={search}
              placeholder={t('workspace.searchPlaceholder')}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>
          <Select
            label={t('fields.academicYear')}
            value={activeAcademicYearId}
            onChange={(value) => {
              setSelectedAcademicYearId(value);
              setPage(1);
            }}
            placeholder={t('placeholders.selectAcademicYear')}
            options={academicYearOptions}
          />
          <Select
            label={t('fields.class')}
            value={selectedClassId}
            onChange={(value) => {
              setSelectedClassId(value);
              setPage(1);
            }}
            placeholder={t('placeholders.selectClass')}
            options={classOptions}
          />
          <Select
            label={t('fields.subject')}
            value={selectedSubjectId}
            onChange={(value) => {
              setSelectedSubjectId(value);
              setPage(1);
            }}
            placeholder={t('placeholders.selectSubject')}
            options={subjectOptions}
          />
          <Select
            label={t('fields.gradeType')}
            value={gradeType}
            onChange={(value) => {
              setGradeType(value);
              setPage(1);
            }}
            options={gradeTypeOptions.map((type) => ({
              value: type,
              label: t(`types.${type.toLowerCase()}`),
            }))}
          />
        </div>

        <div className="mt-3 grid gap-3 xl:grid-cols-5">
          <Select
            label={t('workspace.statusLabel')}
            value={statusFilter}
            onChange={(value) => {
              setStatusFilter(value as 'all' | 'pending_approval' | 'approved' | 'rejected');
              setPage(1);
            }}
            options={[
              { value: 'all', label: t('workspace.all') },
              { value: 'draft', label: t('workspace.status.draft') },
              { value: 'pending_approval', label: t('workspace.status.pending_approval') },
              { value: 'approved', label: t('workspace.status.approved') },
              { value: 'published', label: t('workspace.status.published') },
              { value: 'rejected', label: t('workspace.status.rejected') },
            ]}
          />
          <Select
            label={t('workspace.locked')}
            value={lockFilter}
            onChange={(value) => {
              setLockFilter(value as 'all' | 'locked' | 'unlocked');
              setPage(1);
            }}
            options={[
              { value: 'all', label: t('workspace.all') },
              { value: 'locked', label: t('workspace.lockedOnly') },
              { value: 'unlocked', label: t('workspace.unlockedOnly') },
            ]}
          />
          <Select
            label={t('workspace.sortBy')}
            value={sortBy}
            onChange={(value) => {
              setSortBy(value as 'createdAt' | 'score' | 'gradeType' | 'studentName');
              setPage(1);
            }}
            options={[
              { value: 'createdAt', label: t('workspace.createdAt') },
              { value: 'score', label: t('fields.score') },
              { value: 'gradeType', label: t('fields.gradeType') },
              { value: 'studentName', label: t('fields.student') },
            ]}
          />
          <Select
            label={t('workspace.order')}
            value={sortOrder}
            onChange={(value) => {
              setSortOrder(value as 'asc' | 'desc');
              setPage(1);
            }}
            options={[
              { value: 'desc', label: t('workspace.desc') },
              { value: 'asc', label: t('workspace.asc') },
            ]}
          />
          <div className="flex items-end">
            <Button variant="outline" onClick={resetFilters} className="w-full">
              {t('workspace.reset')}
            </Button>
          </div>
        </div>
      </section>

      <Card>
        <CardHeader>
          <CardTitle>{t('workspace.recordsTitle')}</CardTitle>
        </CardHeader>
        <CardContent>
          {contextLoading ? (
            <div className="flex h-40 items-center justify-center">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
          ) : contextError ? (
            <div className="rounded-2xl border border-danger/20 bg-danger/5 p-4 text-sm text-danger-700">
              {t('messages.loadError')}
            </div>
          ) : (
            <GradeRecordsTable
              data={grades}
              loading={gradesLoading}
              locale={locale}
              pagination={pagination}
              onPageChange={setPage}
              onPageSizeChange={(nextLimit) => {
                setLimit(nextLimit);
                setPage(1);
              }}
            />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
