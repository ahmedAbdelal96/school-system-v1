'use client';

import { useMemo, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import ListKpiBar from '@/components/ui/kpi/ListKpiBar';
import Input from '@/components/ui/input';
import Select from '@/components/form/Select';
import AsyncFilterCombobox from '@/components/form/AsyncFilterCombobox';
import { searchClassOptions, searchSubjectOptions } from '@/lib/api/entity-lookups';
import Button from '@/components/ui/button/Button';
import Alert from '@/components/ui/alert/Alert';
import { DataTable } from '@/components/ui/data-table/DataTable';
import type { ColumnDef } from '@/components/ui/data-table/types';
import {
  useClassExamPerformanceSummary,
  useSubjectExamPerformanceSummary,
} from '@/lib/api/hooks/use-exams-reports';
import { useAllAcademicYears } from '@/lib/api/hooks/use-academic-years';
import { useAcademicTerms } from '@/lib/api/hooks/use-academic-terms';
import { ExamType } from '@/types/exam';
import type {
  ClassExamPerformanceRow,
  ExamOverviewStatus,
  ExamPerformanceQueryDto,
  SubjectExamPerformanceRow,
} from '@/types/exams-reports';

function todayString() {
  return new Date().toISOString().split('T')[0];
}

function daysAgoString(days: number) {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return date.toISOString().split('T')[0];
}

function formatPercent(value: number) {
  return `${value.toFixed(1)}%`;
}

function formatScore(value: number) {
  return value.toFixed(2);
}

function createInitialFilters(): ExamPerformanceQueryDto {
  return {
    dateFrom: daysAgoString(29),
    dateTo: todayString(),
    sortBy: 'passRate',
    sortOrder: 'desc',
    page: 1,
    limit: 10,
    threshold: 80,
  };
}

function SectionCard({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <section className='rounded-2xl border border-border-light bg-surface-primary p-5 shadow-theme-xs'>
      <div className='mb-4'>
        <h2 className='text-lg font-semibold text-text-primary'>{title}</h2>
        {description ? <p className='mt-1 text-sm text-text-secondary'>{description}</p> : null}
      </div>
      {children}
    </section>
  );
}

function PerformanceTable({
  rows,
  title,
  emptyText,
}: {
  rows: (ClassExamPerformanceRow | SubjectExamPerformanceRow)[];
  title: string;
  emptyText: string;
}) {
  const columns: ColumnDef<ClassExamPerformanceRow | SubjectExamPerformanceRow>[] = [
    {
      id: 'name',
      header: 'Name',
      accessor: (row) => ('classId' in row ? row.className : row.subjectName),
      cell: (row) => {
        const name = 'classId' in row ? row.className : row.subjectName;
        const meta = 'classId' in row ? row.gradeLevelName : row.subjectNameAr;
        return (
          <div>
            <p className='font-medium'>{name}</p>
            {meta ? <p className='text-xs text-text-secondary'>{meta}</p> : null}
          </div>
        );
      },
    },
    {
      id: 'passFail',
      header: 'Pass / Fail',
      accessor: (row) => `${row.metrics.passedCount} / ${row.metrics.failedCount}`,
    },
    { id: 'passRate', header: 'Pass Rate', accessor: (row) => formatPercent(row.metrics.passRate) },
    { id: 'averageScore', header: 'Average', accessor: (row) => formatScore(row.metrics.averageScore) },
    {
      id: 'resultCompletenessRate',
      header: 'Completeness',
      accessor: (row) => formatPercent(row.metrics.resultCompletenessRate),
    },
  ];

  return (
    <div className='overflow-hidden rounded-xl border border-border-light'>
      <div className='border-b border-border-light bg-surface-elevated px-4 py-3 text-sm font-semibold text-text-primary'>
        {title}
      </div>
      {rows.length === 0 ? (
        <p className='px-4 py-6 text-sm text-text-secondary'>{emptyText}</p>
      ) : (
        <DataTable
          printTitle={title}
          data={rows}
          columns={columns}
          getRowId={(row) => ('classId' in row ? row.classId : row.subjectId)}
          emptyState={{ title: emptyText }}
          size='sm'
        />
      )}
    </div>
  );
}

export default function ExamsPerformanceSummaryPage() {
  const t = useTranslations('examsReports.performance');
  const isAr = useLocale().startsWith('ar');
  const [draftFilters, setDraftFilters] =
    useState<ExamPerformanceQueryDto>(createInitialFilters);
  const [filters, setFilters] = useState<ExamPerformanceQueryDto>(createInitialFilters);

  const academicYearsQuery = useAllAcademicYears();
  const termsQuery = useAcademicTerms(draftFilters.academicYearId || '');
  const classQuery = useClassExamPerformanceSummary(filters);
  const subjectQuery = useSubjectExamPerformanceSummary(filters);

  const kpis = useMemo(() => {
    const summary = classQuery.data?.summary;
    if (!summary) return [];

    return [
      { key: 'totalExams', label: t('kpis.totalExams'), value: summary.totalExams },
      {
        key: 'passRate',
        label: t('kpis.passRate'),
        value: formatPercent(summary.passRate),
        tone: summary.passRate >= (filters.threshold || 80) ? ('success' as const) : ('warning' as const),
      },
      {
        key: 'averageScore',
        label: t('kpis.averageScore'),
        value: formatScore(summary.averageScore),
        tone: 'info' as const,
      },
      {
        key: 'resultCompletenessRate',
        label: t('kpis.resultCompleteness'),
        value: formatPercent(summary.resultCompletenessRate),
        tone: summary.resultCompletenessRate >= 100 ? ('success' as const) : ('warning' as const),
      },
    ];
  }, [classQuery.data?.summary, filters.threshold, t]);

  const applyFilters = () => setFilters({ ...draftFilters, page: 1 });
  const resetFilters = () => {
    const initial = createInitialFilters();
    setDraftFilters(initial);
    setFilters(initial);
  };

  return (
    <div className='space-y-6'>
      <div className='space-y-2'>
        <h1 className='text-2xl font-bold tracking-tight text-text-primary'>{t('title')}</h1>
        <p className='text-sm text-text-secondary'>{t('description')}</p>
      </div>

      <SectionCard title={t('filters.title')} description={t('filters.description')}>
        <div className='grid gap-4 lg:grid-cols-4'>
          <div className='space-y-1.5'>
            <label className='form-label'>{t('filters.dateFrom')}</label>
            <Input type='date' value={draftFilters.dateFrom} onChange={(e) => setDraftFilters((prev) => ({ ...prev, dateFrom: e.target.value }))} />
          </div>
          <div className='space-y-1.5'>
            <label className='form-label'>{t('filters.dateTo')}</label>
            <Input type='date' value={draftFilters.dateTo} onChange={(e) => setDraftFilters((prev) => ({ ...prev, dateTo: e.target.value }))} />
          </div>
          <Select
            label={t('filters.academicYear')}
            options={[{ value: '', label: t('filters.allAcademicYears') }, ...((academicYearsQuery.data?.data || []).map((y) => ({ value: y.id, label: y.name })) ?? [])]}
            value={draftFilters.academicYearId || ''}
            onChange={(value) => setDraftFilters((prev) => ({ ...prev, academicYearId: value || undefined, termId: undefined }))}
          />
          <Select
            label={t('filters.term')}
            options={[{ value: '', label: t('filters.allTerms') }, ...((termsQuery.data || []).map((term) => ({ value: term.id, label: term.name })) ?? [])]}
            value={draftFilters.termId || ''}
            onChange={(value) => setDraftFilters((prev) => ({ ...prev, termId: value || undefined }))}
            disabled={!draftFilters.academicYearId}
          />
          <AsyncFilterCombobox
            label={t('filters.class')}
            value={draftFilters.classId || ''}
            placeholder={t('filters.allClasses')}
            searchPlaceholder={isAr ? 'ابحث بالاسم أو الكود...' : 'Search by name or code...'}
            minChars={1}
            loadOptions={(search) => searchClassOptions(search, isAr)}
            onChange={(value) => setDraftFilters((prev) => ({ ...prev, classId: value || undefined }))}
          />
          <AsyncFilterCombobox
            label={t('filters.subject')}
            value={draftFilters.subjectId || ''}
            placeholder={t('filters.allSubjects')}
            searchPlaceholder={isAr ? 'ابحث بالاسم أو الكود...' : 'Search by name or code...'}
            minChars={1}
            loadOptions={(search) => searchSubjectOptions(search, isAr)}
            onChange={(value) => setDraftFilters((prev) => ({ ...prev, subjectId: value || undefined }))}
          />
          <Select
            label={t('filters.examType')}
            options={[
              { value: '', label: t('filters.allTypes') },
              { value: ExamType.CHECK_TEST, label: t('examTypes.CheckTest') },
              { value: ExamType.MID_TERM, label: t('examTypes.MidTerm') },
              { value: ExamType.FINAL, label: t('examTypes.Final') },
              { value: ExamType.QUIZ, label: t('examTypes.Quiz') },
            ]}
            value={draftFilters.examType || ''}
            onChange={(value) => setDraftFilters((prev) => ({ ...prev, examType: (value || undefined) as ExamPerformanceQueryDto['examType'] }))}
          />
          <Select
            label={t('filters.status')}
            options={[
              { value: '', label: t('filters.allStatuses') },
              { value: 'UPCOMING', label: t('statuses.UPCOMING') },
              { value: 'COMPLETED', label: t('statuses.COMPLETED') },
            ]}
            value={draftFilters.status || ''}
            onChange={(value) => setDraftFilters((prev) => ({ ...prev, status: (value || undefined) as ExamOverviewStatus | undefined }))}
          />
          <Select
            label={t('filters.sortBy')}
            options={[
              { value: 'passRate', label: t('sort.passRate') },
              { value: 'averageScore', label: t('sort.averageScore') },
              { value: 'resultCompletenessRate', label: t('sort.resultCompletenessRate') },
              { value: 'totalResults', label: t('sort.totalResults') },
              { value: 'totalExams', label: t('sort.totalExams') },
            ]}
            value={draftFilters.sortBy || 'passRate'}
            onChange={(value) => setDraftFilters((prev) => ({ ...prev, sortBy: value as ExamPerformanceQueryDto['sortBy'] }))}
          />
        </div>
        <div className='mt-4 flex flex-wrap gap-3'>
          <Button onClick={applyFilters}>{t('actions.applyFilters')}</Button>
          <Button variant='outline' onClick={resetFilters}>{t('actions.resetFilters')}</Button>
        </div>
      </SectionCard>

      {(classQuery.error || subjectQuery.error) ? (
        <Alert
          variant='error'
          title={t('states.errorTitle')}
          message={t('states.errorMessage')}
        />
      ) : null}

      <ListKpiBar items={kpis} loading={classQuery.isLoading} />

      <div className='grid gap-6 xl:grid-cols-2'>
        <SectionCard title={t('classSection.title')} description={t('classSection.description')}>
          {classQuery.isLoading ? (
            <p className='text-sm text-text-secondary'>{t('states.loadingClass')}</p>
          ) : (
            <PerformanceTable
              title={t('classSection.tableTitle')}
              emptyText={t('states.emptyClass')}
              rows={classQuery.data?.rows || []}
            />
          )}
        </SectionCard>

        <SectionCard title={t('subjectSection.title')} description={t('subjectSection.description')}>
          {subjectQuery.isLoading ? (
            <p className='text-sm text-text-secondary'>{t('states.loadingSubject')}</p>
          ) : (
            <PerformanceTable
              title={t('subjectSection.tableTitle')}
              emptyText={t('states.emptySubject')}
              rows={subjectQuery.data?.rows || []}
            />
          )}
        </SectionCard>
      </div>
    </div>
  );
}
