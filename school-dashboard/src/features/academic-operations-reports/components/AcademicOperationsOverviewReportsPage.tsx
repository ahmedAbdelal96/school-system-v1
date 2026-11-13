'use client';

import { useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import ListKpiBar from '@/components/ui/kpi/ListKpiBar';
import Input from '@/components/ui/input';
import Select from '@/components/form/Select';
import Button from '@/components/ui/button/Button';
import Alert from '@/components/ui/alert/Alert';
import { DataTable } from '@/components/ui/data-table/DataTable';
import type { ColumnDef } from '@/components/ui/data-table/types';
import {
  useAcademicOperationsOverview,
  useAcademicOperationsOverviewBreakdown,
  useAcademicOperationsOverviewDetails,
  useAcademicOperationsOverviewTrend,
} from '@/lib/api/hooks/use-academic-operations-reports';
import { useAcademicYearList } from '@/lib/api/hooks/use-academic-years';
import { useAcademicTerms } from '@/lib/api/hooks/use-academic-terms';
import { useGradeLevelList } from '@/lib/api/hooks/use-grade-levels';
import { useClassList } from '@/lib/api/hooks/use-classes';
import { useSubjectList } from '@/lib/api/hooks/use-subjects';
import { useTeacherList } from '@/lib/api/hooks/use-teachers';
import type {
  AcademicOperationsGapRow,
  AcademicOperationsOverviewQueryDto,
} from '@/types/academic-operations-reports';

function todayString() {
  return new Date().toISOString().split('T')[0];
}

function daysAgoString(days: number) {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return date.toISOString().split('T')[0];
}

function createInitialFilters(): AcademicOperationsOverviewQueryDto {
  return {
    dateFrom: daysAgoString(29),
    dateTo: todayString(),
    timeGrain: 'week',
    sortBy: 'severity',
    sortOrder: 'desc',
    page: 1,
    limit: 10,
  };
}

function formatPercent(value: number) {
  return `${value.toFixed(1)}%`;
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
        {description ? (
          <p className='mt-1 text-sm text-text-secondary'>{description}</p>
        ) : null}
      </div>
      {children}
    </section>
  );
}

function readinessTone(value: 'ready' | 'warning' | 'critical') {
  if (value === 'critical') return 'text-error-600';
  if (value === 'warning') return 'text-warning-600';
  return 'text-success-600';
}

function gapTone(value: 'warning' | 'critical') {
  if (value === 'critical') {
    return 'bg-error-50 text-error-700 dark:bg-error-500/15 dark:text-error-300';
  }
  return 'bg-warning-50 text-warning-700 dark:bg-warning-500/15 dark:text-warning-300';
}

function GapTable({
  rows,
  t,
}: {
  rows: AcademicOperationsGapRow[];
  t: ReturnType<typeof useTranslations>;
}) {
  const columns: ColumnDef<AcademicOperationsGapRow>[] = [
    { id: 'gapType', header: t('table.gapType'), accessor: (row) => t(`gapTypes.${row.gapType}`) },
    {
      id: 'severity',
      header: t('table.severity'),
      accessor: (row) => row.severity,
      cell: (row) => (
        <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${gapTone(row.severity)}`}>
          {t(`severity.${row.severity}`)}
        </span>
      ),
    },
    { id: 'entityName', header: t('table.entity'), accessor: (row) => row.entityName },
    { id: 'gradeLevelName', header: t('table.gradeLevel'), accessor: (row) => row.gradeLevelName || '-' },
    { id: 'message', header: t('table.message'), accessor: (row) => row.message },
  ];

  return (
    <DataTable
      data={rows}
      columns={columns}
      getRowId={(row) => `${row.gapType}-${row.entityId}`}
      emptyState={{ title: t('states.emptyDetails') }}
      size='sm'
    />
  );
}

export default function AcademicOperationsOverviewReportsPage() {
  const t = useTranslations('academicOperationsReports');
  const [draftFilters, setDraftFilters] =
    useState<AcademicOperationsOverviewQueryDto>(createInitialFilters);
  const [filters, setFilters] = useState<AcademicOperationsOverviewQueryDto>(createInitialFilters);

  const academicYearsQuery = useAcademicYearList({ page: 1, limit: 100 });
  const termsQuery = useAcademicTerms(draftFilters.academicYearId || '');
  const gradeLevelsQuery = useGradeLevelList({ page: 1, limit: 100 });
  const classesQuery = useClassList({
    page: 1,
    limit: 100,
    gradeLevelId: draftFilters.gradeLevelId,
  });
  const subjectsQuery = useSubjectList({ page: 1, limit: 100 });
  const teachersQuery = useTeacherList({ page: 1, limit: 100 });

  const overviewQuery = useAcademicOperationsOverview(filters);
  const trendQuery = useAcademicOperationsOverviewTrend(filters);
  const breakdownQuery = useAcademicOperationsOverviewBreakdown(filters);
  const detailsQuery = useAcademicOperationsOverviewDetails(filters);

  const summary = overviewQuery.data?.summary;

  const kpis = useMemo(() => {
    if (!summary) return [];

    return [
      { key: 'totalClasses', label: t('kpis.totalClasses'), value: summary.totalClasses },
      {
        key: 'timetableCoverageRate',
        label: t('kpis.timetableCoverageRate'),
        value: formatPercent(summary.timetableCoverageRate),
        tone:
          summary.timetableCoverageRate >= 80
            ? ('success' as const)
            : ('warning' as const),
      },
      {
        key: 'classSubjectCompletenessRate',
        label: t('kpis.classSubjectCompletenessRate'),
        value: formatPercent(summary.classSubjectCompletenessRate),
        tone:
          summary.classSubjectCompletenessRate >= 80
            ? ('success' as const)
            : ('warning' as const),
      },
      {
        key: 'readinessScore',
        label: t('kpis.readinessScore'),
        value: formatPercent(summary.readinessScore),
        tone: summary.readinessScore >= 80 ? ('success' as const) : ('warning' as const),
      },
    ];
  }, [summary, t]);

  const applyFilters = () => {
    setFilters({ ...draftFilters, page: 1 });
  };

  const resetFilters = () => {
    const initial = createInitialFilters();
    setDraftFilters(initial);
    setFilters(initial);
  };

  const onPageChange = (nextPage: number) => {
    if (nextPage < 1) return;
    setFilters((prev) => ({ ...prev, page: nextPage }));
  };

  const pagination = detailsQuery.data?.pagination;

  return (
    <div className='space-y-6'>
      <div className='space-y-2'>
        <h1 className='text-2xl font-bold tracking-tight text-text-primary'>
          {t('title')}
        </h1>
        <p className='text-sm text-text-secondary'>{t('description')}</p>
      </div>

      <SectionCard title={t('filters.title')} description={t('filters.description')}>
        <div className='grid gap-4 lg:grid-cols-4'>
          <div className='space-y-1.5'>
            <label className='form-label'>{t('filters.dateFrom')}</label>
            <Input
              type='date'
              value={draftFilters.dateFrom}
              onChange={(event) =>
                setDraftFilters((prev) => ({ ...prev, dateFrom: event.target.value }))
              }
            />
          </div>

          <div className='space-y-1.5'>
            <label className='form-label'>{t('filters.dateTo')}</label>
            <Input
              type='date'
              value={draftFilters.dateTo}
              onChange={(event) =>
                setDraftFilters((prev) => ({ ...prev, dateTo: event.target.value }))
              }
            />
          </div>

          <Select
            label={t('filters.academicYear')}
            options={[
              { value: '', label: t('filters.allAcademicYears') },
              ...((academicYearsQuery.data?.data || []).map((year) => ({
                value: year.id,
                label: year.name,
              })) ?? []),
            ]}
            value={draftFilters.academicYearId || ''}
            onChange={(value) =>
              setDraftFilters((prev) => ({
                ...prev,
                academicYearId: value || undefined,
                termId: undefined,
              }))
            }
          />

          <Select
            label={t('filters.term')}
            options={[
              { value: '', label: t('filters.allTerms') },
              ...((termsQuery.data || []).map((term) => ({
                value: term.id,
                label: term.name,
              })) ?? []),
            ]}
            value={draftFilters.termId || ''}
            onChange={(value) =>
              setDraftFilters((prev) => ({ ...prev, termId: value || undefined }))
            }
            disabled={!draftFilters.academicYearId}
          />

          <Select
            label={t('filters.gradeLevel')}
            options={[
              { value: '', label: t('filters.allGradeLevels') },
              ...((gradeLevelsQuery.data?.data || []).map((item) => ({
                value: item.id,
                label: item.name,
              })) ?? []),
            ]}
            value={draftFilters.gradeLevelId || ''}
            onChange={(value) =>
              setDraftFilters((prev) => ({
                ...prev,
                gradeLevelId: value || undefined,
                classId: undefined,
              }))
            }
          />

          <Select
            label={t('filters.class')}
            options={[
              { value: '', label: t('filters.allClasses') },
              ...((classesQuery.data?.data || []).map((item) => ({
                value: item.id,
                label: item.name,
              })) ?? []),
            ]}
            value={draftFilters.classId || ''}
            onChange={(value) =>
              setDraftFilters((prev) => ({ ...prev, classId: value || undefined }))
            }
          />

          <Select
            label={t('filters.subject')}
            options={[
              { value: '', label: t('filters.allSubjects') },
              ...((subjectsQuery.data?.data || []).map((item) => ({
                value: item.id,
                label: item.name,
              })) ?? []),
            ]}
            value={draftFilters.subjectId || ''}
            onChange={(value) =>
              setDraftFilters((prev) => ({ ...prev, subjectId: value || undefined }))
            }
          />

          <Select
            label={t('filters.teacher')}
            options={[
              { value: '', label: t('filters.allTeachers') },
              ...((teachersQuery.data?.data || []).map((item) => ({
                value: item.id,
                label:
                  item.users?.fullName || item.users?.nameAr || item.users?.email || item.id,
              })) ?? []),
            ]}
            value={draftFilters.teacherId || ''}
            onChange={(value) =>
              setDraftFilters((prev) => ({ ...prev, teacherId: value || undefined }))
            }
          />

          <Select
            label={t('filters.status')}
            options={[
              { value: '', label: t('filters.allStatuses') },
              { value: 'active', label: t('statuses.active') },
              { value: 'draft', label: t('statuses.draft') },
              { value: 'inactive', label: t('statuses.inactive') },
            ]}
            value={draftFilters.status || ''}
            onChange={(value) =>
              setDraftFilters((prev) => ({ ...prev, status: value || undefined }))
            }
          />

          <Select
            label={t('filters.timeGrain')}
            options={[
              { value: 'day', label: t('timeGrain.day') },
              { value: 'week', label: t('timeGrain.week') },
              { value: 'month', label: t('timeGrain.month') },
            ]}
            value={draftFilters.timeGrain || 'week'}
            onChange={(value) =>
              setDraftFilters((prev) => ({
                ...prev,
                timeGrain: value as AcademicOperationsOverviewQueryDto['timeGrain'],
              }))
            }
          />

          <Select
            label={t('filters.sortBy')}
            options={[
              { value: 'severity', label: t('sort.severity') },
              { value: 'gapType', label: t('sort.gapType') },
              { value: 'entityName', label: t('sort.entityName') },
              { value: 'gradeLevelName', label: t('sort.gradeLevelName') },
            ]}
            value={draftFilters.sortBy || 'severity'}
            onChange={(value) =>
              setDraftFilters((prev) => ({
                ...prev,
                sortBy: value as AcademicOperationsOverviewQueryDto['sortBy'],
              }))
            }
          />
        </div>

        <div className='mt-4 flex flex-wrap gap-3'>
          <Button onClick={applyFilters}>{t('actions.applyFilters')}</Button>
          <Button variant='outline' onClick={resetFilters}>
            {t('actions.resetFilters')}
          </Button>
        </div>
      </SectionCard>

      {overviewQuery.error || trendQuery.error || breakdownQuery.error || detailsQuery.error ? (
        <Alert
          variant='error'
          title={t('states.errorTitle')}
          message={t('states.errorMessage')}
        />
      ) : null}

      <ListKpiBar items={kpis} loading={overviewQuery.isLoading} />

      {summary ? (
        <SectionCard title={t('summary.title')} description={t('summary.description')}>
          <div className='grid gap-4 md:grid-cols-2 xl:grid-cols-4'>
            <div className='rounded-xl border border-border-light bg-surface-elevated p-4'>
              <p className='text-sm text-text-secondary'>{t('summary.classesWithoutTimetable')}</p>
              <p className='mt-2 text-2xl font-semibold text-error-600'>
                {summary.classesWithoutTimetable}
              </p>
            </div>
            <div className='rounded-xl border border-border-light bg-surface-elevated p-4'>
              <p className='text-sm text-text-secondary'>{t('summary.classesWithoutSubjectMap')}</p>
              <p className='mt-2 text-2xl font-semibold text-warning-600'>
                {summary.classesWithoutSubjectMap}
              </p>
            </div>
            <div className='rounded-xl border border-border-light bg-surface-elevated p-4'>
              <p className='text-sm text-text-secondary'>
                {t('summary.subjectsWithoutTeacherAllocation')}
              </p>
              <p className='mt-2 text-2xl font-semibold text-warning-600'>
                {summary.subjectsWithoutTeacherAllocation}
              </p>
            </div>
            <div className='rounded-xl border border-border-light bg-surface-elevated p-4'>
              <p className='text-sm text-text-secondary'>{t('summary.totalOperationalGaps')}</p>
              <p className='mt-2 text-2xl font-semibold text-error-600'>
                {summary.totalOperationalGaps}
              </p>
            </div>
          </div>

          {overviewQuery.data?.alerts?.length ? (
            <div className='mt-4 space-y-3'>
              {overviewQuery.data.alerts.map((alert) => (
                <Alert
                  key={alert.code}
                  variant={
                    alert.level === 'critical'
                      ? 'error'
                      : alert.level === 'warning'
                        ? 'warning'
                        : 'info'
                  }
                  title={alert.code}
                  message={alert.message}
                />
              ))}
            </div>
          ) : null}
        </SectionCard>
      ) : null}

      <div className='grid gap-6 xl:grid-cols-2'>
        <SectionCard title={t('trend.title')} description={t('trend.description')}>
          {trendQuery.isLoading ? (
            <p className='text-sm text-text-secondary'>{t('states.loadingTrend')}</p>
          ) : (trendQuery.data?.trend || []).length ? (
            <div className='space-y-3'>
              {(trendQuery.data?.trend || []).map((point) => (
                <div key={point.bucketKey} className='rounded-xl border border-border-light p-3'>
                  <p className='text-sm font-medium text-text-primary'>{point.label}</p>
                  <div className='mt-2 grid gap-2 text-xs text-text-secondary sm:grid-cols-3'>
                    <p>
                      {t('trend.timetableSlotsCreated', {
                        count: point.timetableSlotsCreated,
                      })}
                    </p>
                    <p>
                      {t('trend.classSubjectLinksCreated', {
                        count: point.classSubjectLinksCreated,
                      })}
                    </p>
                    <p>
                      {t('trend.teacherSubjectLinksCreated', {
                        count: point.teacherSubjectLinksCreated,
                      })}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className='text-sm text-text-secondary'>{t('states.noTrendData')}</p>
          )}
        </SectionCard>

        <SectionCard title={t('breakdown.title')} description={t('breakdown.description')}>
          {breakdownQuery.isLoading ? (
            <p className='text-sm text-text-secondary'>{t('states.loadingBreakdown')}</p>
          ) : (
            <div className='grid gap-4 md:grid-cols-2'>
              <div className='rounded-xl border border-border-light bg-surface-elevated p-4'>
                <h3 className='mb-3 text-sm font-semibold text-text-primary'>
                  {t('breakdown.byClass')}
                </h3>
                {(breakdownQuery.data?.breakdown.byClass || []).slice(0, 6).map((row) => (
                  <div key={row.classId} className='mb-2 flex items-center justify-between text-sm'>
                    <span className='text-text-primary'>{row.className}</span>
                    <span className={readinessTone(row.readiness)}>
                      {row.subjectLinks}/{row.timetableSlots}
                    </span>
                  </div>
                ))}
                {!(breakdownQuery.data?.breakdown.byClass || []).length ? (
                  <p className='text-sm text-text-secondary'>{t('states.noBreakdownData')}</p>
                ) : null}
              </div>

              <div className='rounded-xl border border-border-light bg-surface-elevated p-4'>
                <h3 className='mb-3 text-sm font-semibold text-text-primary'>
                  {t('breakdown.bySubject')}
                </h3>
                {(breakdownQuery.data?.breakdown.bySubject || []).slice(0, 6).map((row) => (
                  <div
                    key={row.subjectId}
                    className='mb-2 flex items-center justify-between text-sm'
                  >
                    <span className='text-text-primary'>{row.subjectName}</span>
                    <span className={readinessTone(row.readiness)}>
                      {row.teacherAllocations}/{row.classLinks}
                    </span>
                  </div>
                ))}
                {!(breakdownQuery.data?.breakdown.bySubject || []).length ? (
                  <p className='text-sm text-text-secondary'>{t('states.noBreakdownData')}</p>
                ) : null}
              </div>
            </div>
          )}
        </SectionCard>
      </div>

      <SectionCard title={t('table.title')} description={t('table.description')}>
        {detailsQuery.isLoading ? (
          <p className='text-sm text-text-secondary'>{t('states.loadingDetails')}</p>
        ) : detailsQuery.data?.rows.length ? (
          <>
            <GapTable rows={detailsQuery.data.rows} t={t} />
            <div className='mt-4 flex items-center justify-between gap-3'>
              <p className='text-sm text-text-secondary'>
                {t('table.pagination', {
                  page: pagination?.page || 1,
                  totalPages: pagination?.totalPages || 1,
                  total: pagination?.total || 0,
                })}
              </p>
              <div className='flex gap-2'>
                <Button
                  variant='outline'
                  onClick={() => onPageChange((filters.page || 1) - 1)}
                  disabled={(filters.page || 1) <= 1}
                >
                  {t('actions.previous')}
                </Button>
                <Button
                  variant='outline'
                  onClick={() => onPageChange((filters.page || 1) + 1)}
                  disabled={Boolean(pagination && (filters.page || 1) >= pagination.totalPages)}
                >
                  {t('actions.next')}
                </Button>
              </div>
            </div>
          </>
        ) : (
          <p className='text-sm text-text-secondary'>{t('states.emptyDetails')}</p>
        )}
      </SectionCard>
    </div>
  );
}
