'use client';

import { useMemo, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { StudentNameWithCode } from '@/components/common/StudentNameWithCode';
import ListKpiBar from '@/components/ui/kpi/ListKpiBar';
import Input from '@/components/ui/input';
import Select from '@/components/form/Select';
import Button from '@/components/ui/button/Button';
import Alert from '@/components/ui/alert/Alert';
import { DataTable } from '@/components/ui/data-table/DataTable';
import type { ColumnDef } from '@/components/ui/data-table/types';
import {
  useHomeworkAssignmentBacklog,
  useHomeworkGradingBacklog,
  useHomeworkOverview,
  useHomeworkOverviewAssignments,
  useHomeworkOverviewBreakdown,
  useHomeworkOverviewTrend,
  useHomeworkRiskFollowUp,
  useHomeworkStudentDetail,
  useHomeworkStudentSummary,
  useHomeworkTeacherDrilldown,
} from '@/lib/api/hooks/use-homework-reports';
import { useAcademicYearList } from '@/lib/api/hooks/use-academic-years';
import { useAcademicTerms } from '@/lib/api/hooks/use-academic-terms';
import { useGradeLevelList } from '@/lib/api/hooks/use-grade-levels';
import { useClassList } from '@/lib/api/hooks/use-classes';
import { useSubjectList } from '@/lib/api/hooks/use-subjects';
import { useTeacherList } from '@/lib/api/hooks/use-teachers';
import type {
  HomeworkOverviewAssignmentRow,
  HomeworkOverviewQueryDto,
  HomeworkOverviewStatus,
  HomeworkStudentRiskLevel,
} from '@/types/homework-reports';

function todayString() {
  return new Date().toISOString().split('T')[0];
}

function daysAgoString(days: number) {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return date.toISOString().split('T')[0];
}

function createInitialFilters(): HomeworkOverviewQueryDto {
  return {
    dateFrom: daysAgoString(29),
    dateTo: todayString(),
    timeGrain: 'day',
    sortBy: 'dueDate',
    sortOrder: 'desc',
    page: 1,
    limit: 10,
  };
}

function formatPercent(value: number) {
  return `${value.toFixed(1)}%`;
}

function getStatusTone(status: HomeworkOverviewStatus) {
  switch (status) {
    case 'active':
      return 'bg-info-50 text-info-700 dark:bg-info-500/15 dark:text-info-300';
    case 'overdue':
      return 'bg-error-50 text-error-700 dark:bg-error-500/15 dark:text-error-300';
    case 'closed':
    default:
      return 'bg-success-50 text-success-700 dark:bg-success-500/15 dark:text-success-300';
  }
}

function getRiskTone(risk: HomeworkStudentRiskLevel) {
  switch (risk) {
    case 'high':
      return 'bg-error-50 text-error-700 dark:bg-error-500/15 dark:text-error-300';
    case 'medium':
      return 'bg-warning-50 text-warning-700 dark:bg-warning-500/15 dark:text-warning-300';
    case 'low':
    default:
      return 'bg-success-50 text-success-700 dark:bg-success-500/15 dark:text-success-300';
  }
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

function TrendList({
  points,
  t,
}: {
  points: {
    bucketKey: string;
    label: string;
    totalHomework: number;
    submissionCompletionRate: number;
    gradingProgressRate: number;
    lateSubmissions: number;
  }[];
  t: ReturnType<typeof useTranslations>;
}) {
  if (points.length === 0) {
    return <p className='text-sm text-text-secondary'>{t('states.noTrendData')}</p>;
  }

  return (
    <div className='space-y-3'>
      {points.map((point) => (
        <div key={point.bucketKey} className='space-y-1'>
          <div className='flex items-center justify-between gap-3 text-sm'>
            <span className='font-medium text-text-primary'>{point.label}</span>
            <span className='text-text-secondary'>{t('trend.homeworkCount', { count: point.totalHomework })}</span>
          </div>
          <div className='h-2 overflow-hidden rounded-full bg-surface-tertiary'>
            <div
              className='h-full rounded-full bg-primary transition-all'
              style={{ width: `${Math.max(0, Math.min(100, point.submissionCompletionRate))}%` }}
            />
          </div>
          <div className='flex flex-wrap gap-3 text-xs text-text-secondary'>
            <span>{t('trend.completionRate', { value: formatPercent(point.submissionCompletionRate) })}</span>
            <span>{t('trend.gradingRate', { value: formatPercent(point.gradingProgressRate) })}</span>
            <span>{t('trend.lateSubmissions', { count: point.lateSubmissions })}</span>
          </div>
        </div>
      ))}
    </div>
  );
}

function AssignmentsTable({
  rows,
  t,
}: {
  rows: HomeworkOverviewAssignmentRow[];
  t: ReturnType<typeof useTranslations>;
}) {
  const columns: ColumnDef<HomeworkOverviewAssignmentRow>[] = [
    {
      id: 'assignment',
      header: t('table.assignment'),
      accessor: (row) => row.title,
      cell: (row) => (
        <div>
          <p className='font-medium'>{row.title}</p>
          <p className='text-xs text-text-secondary'>{t('table.createdAtLabel', { date: row.createdAt })}</p>
        </div>
      ),
    },
    { id: 'dueDate', header: t('table.dueDate'), accessor: (row) => row.dueDate },
    {
      id: 'status',
      header: t('table.status'),
      accessor: (row) => row.status,
      cell: (row) => (
        <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${getStatusTone(row.status)}`}>
          {t(`statuses.${row.status}`)}
        </span>
      ),
    },
    { id: 'className', header: t('table.class'), accessor: (row) => row.className || '-' },
    { id: 'subjectName', header: t('table.subject'), accessor: (row) => row.subjectName || '-' },
    { id: 'teacherName', header: t('table.teacher'), accessor: (row) => row.teacherName || '-' },
    {
      id: 'submissions',
      header: t('table.submissions'),
      accessor: (row) => `${row.submittedCount} / ${row.assignedCount}`,
      cell: (row) => (
        <div>
          <p>{row.submittedCount} / {row.assignedCount}</p>
          <p className='text-xs text-text-secondary'>{formatPercent(row.completionRate)}</p>
        </div>
      ),
    },
    {
      id: 'grading',
      header: t('table.grading'),
      accessor: (row) => `${row.gradedCount} / ${row.submittedCount}`,
      cell: (row) => (
        <div>
          <p>{row.gradedCount} / {row.submittedCount}</p>
          <p className='text-xs text-text-secondary'>{formatPercent(row.gradingRate)} - {t('table.late', { count: row.lateSubmissions })}</p>
        </div>
      ),
    },
  ];

  return (
    <DataTable
      data={rows}
      columns={columns}
      getRowId={(row) => row.homeworkId}
      emptyState={{ title: t('states.emptyAssignments') }}
      size='sm'
    />
  );
}

export default function HomeworkOverviewReportsPage() {
  const t = useTranslations('homeworkReports');
  const isAr = useLocale() === 'ar';
  const [draftFilters, setDraftFilters] = useState<HomeworkOverviewQueryDto>(createInitialFilters);
  const [filters, setFilters] = useState<HomeworkOverviewQueryDto>(createInitialFilters);
  const [selectedStudentId, setSelectedStudentId] = useState<string | undefined>(undefined);

  const academicYearsQuery = useAcademicYearList({ page: 1, limit: 100 });
  const termsQuery = useAcademicTerms(draftFilters.academicYearId || '');
  const gradeLevelsQuery = useGradeLevelList({ page: 1, limit: 100 });
  const classesQuery = useClassList({ page: 1, limit: 100, gradeLevelId: draftFilters.gradeLevelId });
  const subjectsQuery = useSubjectList({ page: 1, limit: 100 });
  const teachersQuery = useTeacherList({ page: 1, limit: 100 });

  const overviewQuery = useHomeworkOverview(filters);
  const trendQuery = useHomeworkOverviewTrend(filters);
  const breakdownQuery = useHomeworkOverviewBreakdown(filters);
  const assignmentsQuery = useHomeworkOverviewAssignments(filters);
  const gradingBacklogQuery = useHomeworkGradingBacklog(filters);
  const assignmentBacklogQuery = useHomeworkAssignmentBacklog(filters);
  const teacherDrilldownQuery = useHomeworkTeacherDrilldown(filters);
  const studentSummaryQuery = useHomeworkStudentSummary(filters);
  const studentDetailQuery = useHomeworkStudentDetail(selectedStudentId, filters);
  const riskFollowUpQuery = useHomeworkRiskFollowUp(filters);

  const summary = overviewQuery.data?.summary;

  const kpis = useMemo(() => {
    if (!summary) return [];

    return [
      { key: 'totalHomework', label: t('kpis.totalHomework'), value: summary.totalHomework },
      {
        key: 'submissionCompletionRate',
        label: t('kpis.submissionCompletionRate'),
        value: formatPercent(summary.submissionCompletionRate),
        tone: summary.submissionCompletionRate >= 70 ? ('success' as const) : ('warning' as const),
      },
      {
        key: 'gradingProgressRate',
        label: t('kpis.gradingProgressRate'),
        value: formatPercent(summary.gradingProgressRate),
        tone: summary.gradingProgressRate >= 80 ? ('success' as const) : ('warning' as const),
      },
      {
        key: 'lateSubmissionRate',
        label: t('kpis.lateSubmissionRate'),
        value: formatPercent(summary.lateSubmissionRate),
        tone: summary.lateSubmissionRate <= 20 ? ('success' as const) : ('warning' as const),
      },
    ];
  }, [summary, t]);

  const applyFilters = () => {
    setFilters({ ...draftFilters, page: 1 });
    setSelectedStudentId(undefined);
  };

  const resetFilters = () => {
    const initial = createInitialFilters();
    setDraftFilters(initial);
    setFilters(initial);
    setSelectedStudentId(undefined);
  };

  const onPageChange = (nextPage: number) => {
    if (nextPage < 1) return;
    setFilters((prev) => ({ ...prev, page: nextPage }));
  };

  const pagination = assignmentsQuery.data?.pagination;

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
            <Input type='date' value={draftFilters.dateFrom} onChange={(event) => setDraftFilters((prev) => ({ ...prev, dateFrom: event.target.value }))} />
          </div>

          <div className='space-y-1.5'>
            <label className='form-label'>{t('filters.dateTo')}</label>
            <Input type='date' value={draftFilters.dateTo} onChange={(event) => setDraftFilters((prev) => ({ ...prev, dateTo: event.target.value }))} />
          </div>

          <Select
            label={t('filters.academicYear')}
            options={[
              { value: '', label: t('filters.allAcademicYears') },
              ...((academicYearsQuery.data?.data || []).map((year) => ({ value: year.id, label: year.name })) ?? []),
            ]}
            value={draftFilters.academicYearId || ''}
            onChange={(value) => setDraftFilters((prev) => ({ ...prev, academicYearId: value || undefined, termId: undefined }))}
          />

          <Select
            label={t('filters.term')}
            options={[
              { value: '', label: t('filters.allTerms') },
              ...((termsQuery.data || []).map((term) => ({ value: term.id, label: term.name })) ?? []),
            ]}
            value={draftFilters.termId || ''}
            onChange={(value) => setDraftFilters((prev) => ({ ...prev, termId: value || undefined }))}
            disabled={!draftFilters.academicYearId}
          />

          <Select
            label={t('filters.gradeLevel')}
            options={[
              { value: '', label: t('filters.allGradeLevels') },
              ...((gradeLevelsQuery.data?.data || []).map((item) => ({ value: item.id, label: item.name })) ?? []),
            ]}
            value={draftFilters.gradeLevelId || ''}
            onChange={(value) => setDraftFilters((prev) => ({ ...prev, gradeLevelId: value || undefined, classId: undefined }))}
          />

          <Select
            label={t('filters.class')}
            options={[
              { value: '', label: t('filters.allClasses') },
              ...((classesQuery.data?.data || []).map((item) => ({ value: item.id, label: item.name })) ?? []),
            ]}
            value={draftFilters.classId || ''}
            onChange={(value) => setDraftFilters((prev) => ({ ...prev, classId: value || undefined }))}
          />

          <Select
            label={t('filters.subject')}
            options={[
              { value: '', label: t('filters.allSubjects') },
              ...((subjectsQuery.data?.data || []).map((item) => ({ value: item.id, label: item.name })) ?? []),
            ]}
            value={draftFilters.subjectId || ''}
            onChange={(value) => setDraftFilters((prev) => ({ ...prev, subjectId: value || undefined }))}
          />

          <Select
            label={t('filters.teacher')}
            options={[
              { value: '', label: t('filters.allTeachers') },
              ...((teachersQuery.data?.data || []).map((item) => ({ value: item.id, label: item.users?.fullName || item.users?.nameAr || item.id })) ?? []),
            ]}
            value={draftFilters.teacherId || ''}
            onChange={(value) => setDraftFilters((prev) => ({ ...prev, teacherId: value || undefined }))}
          />

          <Select
            label={t('filters.status')}
            options={[
              { value: '', label: t('filters.allStatuses') },
              { value: 'active', label: t('statuses.active') },
              { value: 'overdue', label: t('statuses.overdue') },
              { value: 'closed', label: t('statuses.closed') },
            ]}
            value={draftFilters.status || ''}
            onChange={(value) => setDraftFilters((prev) => ({ ...prev, status: (value || undefined) as HomeworkOverviewQueryDto['status'] }))}
          />

          <Select
            label={t('filters.timeGrain')}
            options={[
              { value: 'day', label: t('timeGrain.day') },
              { value: 'week', label: t('timeGrain.week') },
              { value: 'month', label: t('timeGrain.month') },
            ]}
            value={draftFilters.timeGrain || 'day'}
            onChange={(value) => setDraftFilters((prev) => ({ ...prev, timeGrain: value as HomeworkOverviewQueryDto['timeGrain'] }))}
          />

          <Select
            label={t('filters.sortBy')}
            options={[
              { value: 'dueDate', label: t('sort.dueDate') },
              { value: 'createdAt', label: t('sort.createdAt') },
              { value: 'title', label: t('sort.title') },
              { value: 'completionRate', label: t('sort.completionRate') },
              { value: 'gradingRate', label: t('sort.gradingRate') },
              { value: 'lateSubmissions', label: t('sort.lateSubmissions') },
            ]}
            value={draftFilters.sortBy || 'dueDate'}
            onChange={(value) => setDraftFilters((prev) => ({ ...prev, sortBy: value as HomeworkOverviewQueryDto['sortBy'] }))}
          />
        </div>

        <div className='mt-4 flex flex-wrap gap-3'>
          <Button onClick={applyFilters}>{t('actions.applyFilters')}</Button>
          <Button variant='outline' onClick={resetFilters}>{t('actions.resetFilters')}</Button>
        </div>
      </SectionCard>

      {(overviewQuery.error ||
        trendQuery.error ||
        breakdownQuery.error ||
        assignmentsQuery.error ||
        gradingBacklogQuery.error ||
        assignmentBacklogQuery.error ||
        teacherDrilldownQuery.error ||
        studentSummaryQuery.error ||
        studentDetailQuery.error ||
        riskFollowUpQuery.error) ? (
        <Alert variant='error' title={t('states.errorTitle')} message={t('states.errorMessage')} />
      ) : null}

      <ListKpiBar items={kpis} loading={overviewQuery.isLoading} />

      {summary ? (
        <SectionCard title={t('summary.title')} description={t('summary.description')}>
          <div className='grid gap-4 md:grid-cols-2 xl:grid-cols-4'>
            <div className='rounded-xl border border-border-light bg-surface-elevated p-4'>
              <p className='text-sm text-text-secondary'>{t('summary.activeHomework')}</p>
              <p className='mt-2 text-2xl font-semibold text-info-500'>{summary.activeHomework}</p>
            </div>
            <div className='rounded-xl border border-border-light bg-surface-elevated p-4'>
              <p className='text-sm text-text-secondary'>{t('summary.overdueHomework')}</p>
              <p className='mt-2 text-2xl font-semibold text-error-600'>{summary.overdueHomework}</p>
            </div>
            <div className='rounded-xl border border-border-light bg-surface-elevated p-4'>
              <p className='text-sm text-text-secondary'>{t('summary.closedHomework')}</p>
              <p className='mt-2 text-2xl font-semibold text-success-600'>{summary.closedHomework}</p>
            </div>
            <div className='rounded-xl border border-border-light bg-surface-elevated p-4'>
              <p className='text-sm text-text-secondary'>{t('summary.pendingGrading')}</p>
              <p className='mt-2 text-2xl font-semibold text-warning-500'>{summary.pendingGrading}</p>
            </div>
          </div>

          {overviewQuery.data?.alerts?.length ? (
            <div className='mt-4 space-y-3'>
              {overviewQuery.data.alerts.map((alert) => (
                <Alert
                  key={alert.code}
                  variant={alert.level === 'critical' ? 'error' : alert.level === 'warning' ? 'warning' : 'info'}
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
          ) : (
            <TrendList points={trendQuery.data?.trend || []} t={t} />
          )}
        </SectionCard>

        <SectionCard title={t('breakdown.title')} description={t('breakdown.description')}>
          {breakdownQuery.isLoading ? (
            <p className='text-sm text-text-secondary'>{t('states.loadingBreakdown')}</p>
          ) : (
            <div className='grid gap-4 md:grid-cols-2'>
              <div className='rounded-xl border border-border-light bg-surface-elevated p-4'>
                <h3 className='mb-3 text-sm font-semibold text-text-primary'>{t('breakdown.byClass')}</h3>
                {(breakdownQuery.data?.breakdown.byClass || []).slice(0, 5).map((row) => (
                  <div key={row.classId} className='mb-2 flex items-center justify-between text-sm'>
                    <span className='text-text-primary'>{row.className}</span>
                    <span className='text-text-secondary'>{row.totalHomework}</span>
                  </div>
                ))}
                {!(breakdownQuery.data?.breakdown.byClass || []).length ? (
                  <p className='text-sm text-text-secondary'>{t('states.noBreakdownData')}</p>
                ) : null}
              </div>

              <div className='rounded-xl border border-border-light bg-surface-elevated p-4'>
                <h3 className='mb-3 text-sm font-semibold text-text-primary'>{t('breakdown.bySubject')}</h3>
                {(breakdownQuery.data?.breakdown.bySubject || []).slice(0, 5).map((row) => (
                  <div key={row.subjectId} className='mb-2 flex items-center justify-between text-sm'>
                    <span className='text-text-primary'>{row.subjectName}</span>
                    <span className='text-text-secondary'>{row.totalHomework}</span>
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
        {assignmentsQuery.isLoading ? (
          <p className='text-sm text-text-secondary'>{t('states.loadingAssignments')}</p>
        ) : assignmentsQuery.data?.rows.length ? (
          <>
            <AssignmentsTable rows={assignmentsQuery.data.rows} t={t} />
            <div className='mt-4 flex items-center justify-between gap-3'>
              <p className='text-sm text-text-secondary'>
                {t('table.pagination', {
                  page: pagination?.page || 1,
                  totalPages: pagination?.totalPages || 1,
                  total: pagination?.total || 0,
                })}
              </p>
              <div className='flex gap-2'>
                <Button variant='outline' onClick={() => onPageChange((filters.page || 1) - 1)} disabled={(filters.page || 1) <= 1}>
                  {t('actions.previous')}
                </Button>
                <Button variant='outline' onClick={() => onPageChange((filters.page || 1) + 1)} disabled={Boolean(pagination && (filters.page || 1) >= pagination.totalPages)}>
                  {t('actions.next')}
                </Button>
              </div>
            </div>
          </>
        ) : (
          <p className='text-sm text-text-secondary'>{t('states.emptyAssignments')}</p>
        )}
      </SectionCard>

      <div className='grid gap-6 xl:grid-cols-2'>
        <SectionCard title={t('phase2.grading.title')} description={t('phase2.grading.description')}>
          {gradingBacklogQuery.isLoading ? (
            <p className='text-sm text-text-secondary'>{t('phase2.states.loadingGradingBacklog')}</p>
          ) : gradingBacklogQuery.data?.rows.length ? (
            <div className='space-y-3'>
              <div className='grid gap-3 md:grid-cols-3'>
                <div className='rounded-lg border border-border-light bg-surface-elevated p-3 text-sm'>
                  <p className='text-text-secondary'>{t('phase2.grading.totalAssignments')}</p>
                  <p className='mt-1 text-lg font-semibold text-text-primary'>{gradingBacklogQuery.data.summary.totalAssignmentsWithPendingGrading}</p>
                </div>
                <div className='rounded-lg border border-border-light bg-surface-elevated p-3 text-sm'>
                  <p className='text-text-secondary'>{t('phase2.grading.totalPending')}</p>
                  <p className='mt-1 text-lg font-semibold text-text-primary'>{gradingBacklogQuery.data.summary.totalPendingGradingSubmissions}</p>
                </div>
                <div className='rounded-lg border border-border-light bg-surface-elevated p-3 text-sm'>
                  <p className='text-text-secondary'>{t('phase2.grading.highBacklog')}</p>
                  <p className='mt-1 text-lg font-semibold text-text-primary'>{gradingBacklogQuery.data.summary.highBacklogAssignments}</p>
                </div>
              </div>
              <div className='space-y-2'>
                {gradingBacklogQuery.data.rows.slice(0, 8).map((row) => (
                  <div key={row.homeworkId} className='rounded-lg border border-border-light bg-surface-elevated p-3 text-sm'>
                    <div className='flex items-center justify-between gap-3'>
                      <p className='font-medium text-text-primary'>{row.title}</p>
                      <p className='text-text-secondary'>{t('phase2.grading.pendingCount', { count: row.pendingGradingCount })}</p>
                    </div>
                    <p className='mt-1 text-xs text-text-secondary'>
                      {row.className || '-'} · {row.teacherName || '-'} · {t('phase2.grading.daysPending', { count: row.daysPending })}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <p className='text-sm text-text-secondary'>{t('phase2.states.emptyGradingBacklog')}</p>
          )}
        </SectionCard>

        <SectionCard title={t('phase2.assignment.title')} description={t('phase2.assignment.description')}>
          {assignmentBacklogQuery.isLoading ? (
            <p className='text-sm text-text-secondary'>{t('phase2.states.loadingAssignmentBacklog')}</p>
          ) : assignmentBacklogQuery.data?.rows.length ? (
            <div className='space-y-3'>
              <div className='grid gap-3 md:grid-cols-3'>
                <div className='rounded-lg border border-border-light bg-surface-elevated p-3 text-sm'>
                  <p className='text-text-secondary'>{t('phase2.assignment.totalAssignments')}</p>
                  <p className='mt-1 text-lg font-semibold text-text-primary'>{assignmentBacklogQuery.data.summary.totalAssignmentsWithBacklog}</p>
                </div>
                <div className='rounded-lg border border-border-light bg-surface-elevated p-3 text-sm'>
                  <p className='text-text-secondary'>{t('phase2.assignment.totalPending')}</p>
                  <p className='mt-1 text-lg font-semibold text-text-primary'>{assignmentBacklogQuery.data.summary.totalPendingSubmissions}</p>
                </div>
                <div className='rounded-lg border border-border-light bg-surface-elevated p-3 text-sm'>
                  <p className='text-text-secondary'>{t('phase2.assignment.lowCompletion')}</p>
                  <p className='mt-1 text-lg font-semibold text-text-primary'>{assignmentBacklogQuery.data.summary.lowCompletionAssignments}</p>
                </div>
              </div>
              <div className='space-y-2'>
                {assignmentBacklogQuery.data.rows.slice(0, 8).map((row) => (
                  <div key={row.homeworkId} className='rounded-lg border border-border-light bg-surface-elevated p-3 text-sm'>
                    <div className='flex items-center justify-between gap-3'>
                      <p className='font-medium text-text-primary'>{row.title}</p>
                      <p className='text-text-secondary'>{row.pendingSubmissionCount} {t('phase2.assignment.pendingSubmissions')}</p>
                    </div>
                    <p className='mt-1 text-xs text-text-secondary'>
                      {row.className || '-'} · {row.subjectName || '-'} · {t('phase2.assignment.completion', { value: formatPercent(row.completionRate) })}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <p className='text-sm text-text-secondary'>{t('phase2.states.emptyAssignmentBacklog')}</p>
          )}
        </SectionCard>
      </div>

      <div className='grid gap-6 xl:grid-cols-2'>
        <SectionCard title={t('phase2.teacher.title')} description={t('phase2.teacher.description')}>
          {teacherDrilldownQuery.isLoading ? (
            <p className='text-sm text-text-secondary'>{t('phase2.states.loadingTeacherDrilldown')}</p>
          ) : teacherDrilldownQuery.data?.rows.length ? (
            <div className='space-y-2'>
              {teacherDrilldownQuery.data.rows.slice(0, 10).map((row) => (
                <div key={row.teacherId} className='rounded-lg border border-border-light bg-surface-elevated p-3 text-sm'>
                  <div className='flex items-center justify-between gap-3'>
                    <p className='font-medium text-text-primary'>{row.teacherName}</p>
                    <p className='text-text-secondary'>{row.pendingGradingCount} {t('phase2.teacher.pendingGrading')}</p>
                  </div>
                  <p className='mt-1 text-xs text-text-secondary'>
                    {t('phase2.teacher.completion', { value: formatPercent(row.submissionCompletionRate) })} · {t('phase2.teacher.gradingRate', { value: formatPercent(row.gradingProgressRate) })}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <p className='text-sm text-text-secondary'>{t('phase2.states.emptyTeacherDrilldown')}</p>
          )}
        </SectionCard>

        <SectionCard title={t('phase2.risk.title')} description={t('phase2.risk.description')}>
          {riskFollowUpQuery.isLoading ? (
            <p className='text-sm text-text-secondary'>{t('phase2.states.loadingRisk')}</p>
          ) : riskFollowUpQuery.data?.rows.length ? (
            <div className='space-y-2'>
              {riskFollowUpQuery.data.rows.slice(0, 10).map((row) => (
                <div key={row.studentId} className='rounded-lg border border-border-light bg-surface-elevated p-3 text-sm'>
                  <div className='flex items-center justify-between gap-3'>
                    <p className='font-medium text-text-primary'><StudentNameWithCode name={isAr ? row.studentNameAr || row.studentName : row.studentName} code={row.studentCode} /></p>
                    <span className={`rounded-full px-2 py-0.5 text-xs ${getRiskTone(row.riskLevel)}`}>
                      {t(`phase2.risk.levels.${row.riskLevel}`)}
                    </span>
                  </div>
                  <p className='mt-1 text-xs text-text-secondary'>
                    {t('phase2.risk.missingCount', { count: row.missingCount })} · {t('phase2.risk.lateCount', { count: row.lateSubmissions })} · {t('phase2.risk.completion', { value: formatPercent(row.completionRate) })}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <p className='text-sm text-text-secondary'>{t('phase2.states.emptyRisk')}</p>
          )}
        </SectionCard>
      </div>

      <SectionCard title={t('phase2.students.title')} description={t('phase2.students.description')}>
          {studentSummaryQuery.isLoading ? (
            <p className='text-sm text-text-secondary'>{t('phase2.states.loadingStudentSummary')}</p>
          ) : studentSummaryQuery.data?.rows.length ? (
            <div className='grid gap-6 xl:grid-cols-2'>
              <DataTable
                data={studentSummaryQuery.data.rows.slice(0, 20)}
                columns={[
                  { id: 'studentName', header: t('phase2.students.student'), accessor: (row) => isAr ? row.studentNameAr || row.studentName : row.studentName, cell: (row) => <StudentNameWithCode name={isAr ? row.studentNameAr || row.studentName : row.studentName} code={row.studentCode} /> },
                  { id: 'className', header: t('phase2.students.class'), accessor: (row) => row.className || '-' },
                  { id: 'completionRate', header: t('phase2.students.completion'), accessor: (row) => formatPercent(row.completionRate) },
                  { id: 'missingCount', header: t('phase2.students.missing'), accessor: (row) => row.missingCount },
                  {
                    id: 'riskLevel',
                    header: t('phase2.students.risk'),
                    accessor: (row) => row.riskLevel,
                    cell: (row) => (
                      <span className={`rounded-full px-2 py-0.5 text-xs ${getRiskTone(row.riskLevel)}`}>
                        {t(`phase2.risk.levels.${row.riskLevel}`)}
                      </span>
                    ),
                  },
                ]}
                getRowId={(row) => row.studentId}
                onRowClick={(row) => setSelectedStudentId(row.studentId)}
                emptyState={{ title: t('phase2.states.emptyStudentSummary') }}
                size='sm'
              />

              <div className='rounded-xl border border-border-light bg-surface-elevated p-4'>
                <h3 className='mb-3 text-sm font-semibold text-text-primary'>{t('phase2.students.detailTitle')}</h3>
                {!selectedStudentId ? (
                  <p className='text-sm text-text-secondary'>{t('phase2.students.selectStudent')}</p>
              ) : studentDetailQuery.isLoading ? (
                <p className='text-sm text-text-secondary'>{t('phase2.states.loadingStudentDetail')}</p>
              ) : studentDetailQuery.data?.rows.length ? (
                <div className='space-y-2'>
                  <p className='text-sm font-medium text-text-primary'>
                    <StudentNameWithCode name={isAr ? studentDetailQuery.data.summary.studentNameAr || studentDetailQuery.data.summary.studentName : studentDetailQuery.data.summary.studentName} code={studentDetailQuery.data.summary.studentCode} />
                    {t('phase2.students.missing')}: {studentDetailQuery.data.summary.missingCount}
                  </p>
                  {studentDetailQuery.data.rows.slice(0, 12).map((row) => (
                    <div key={row.homeworkId} className='rounded-lg border border-border-light bg-surface-primary p-2 text-xs'>
                      <div className='flex items-center justify-between gap-2'>
                        <span className='font-medium text-text-primary'>{row.title}</span>
                        <span className='text-text-secondary'>{row.dueDate}</span>
                      </div>
                      <p className='mt-1 text-text-secondary'>{t(`phase2.students.submissionStatus.${row.submissionStatus}`)}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className='text-sm text-text-secondary'>{t('phase2.states.emptyStudentDetail')}</p>
              )}
            </div>
          </div>
        ) : (
          <p className='text-sm text-text-secondary'>{t('phase2.states.emptyStudentSummary')}</p>
        )}
      </SectionCard>
    </div>
  );
}
