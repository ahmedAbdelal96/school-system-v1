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
  useStudentExamHistory,
  useStudentExamSummary,
  useStudentExamTrend,
} from '@/lib/api/hooks/use-exams-reports';
import { useAcademicYearList } from '@/lib/api/hooks/use-academic-years';
import { useAcademicTerms } from '@/lib/api/hooks/use-academic-terms';
import { useSubjectList } from '@/lib/api/hooks/use-subjects';
import { useStudentList } from '@/lib/api/hooks/use-students';
import { ExamType } from '@/types/exam';
import type {
  ExamOverviewStatus,
  StudentExamHistoryRow,
  StudentExamReportQueryDto,
} from '@/types/exams-reports';

function todayString() {
  return new Date().toISOString().split('T')[0];
}

function daysAgoString(days: number) {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return date.toISOString().split('T')[0];
}

function createInitialFilters(): StudentExamReportQueryDto {
  return {
    dateFrom: daysAgoString(29),
    dateTo: todayString(),
    timeGrain: 'day',
    threshold: 80,
    page: 1,
    limit: 20,
    sortBy: 'examDate',
    sortOrder: 'desc',
  };
}

function formatPercent(value: number) {
  return `${value.toFixed(1)}%`;
}

function formatScore(value: number | null | undefined) {
  if (value === null || value === undefined) return '-';
  return value.toFixed(2);
}

function getStatusTone(status: ExamOverviewStatus) {
  return status === 'COMPLETED'
    ? 'bg-success-50 text-success-700 dark:bg-success-500/15 dark:text-success-300'
    : 'bg-info-50 text-info-700 dark:bg-info-500/15 dark:text-info-300';
}

function getResultTone(row: StudentExamHistoryRow) {
  if (!row.hasResult) return 'bg-surface-tertiary text-text-secondary';
  if (row.isPass) return 'bg-success-50 text-success-700 dark:bg-success-500/15 dark:text-success-300';
  return 'bg-error-50 text-error-700 dark:bg-error-500/15 dark:text-error-300';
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
  points: { label: string; totalExams: number; passRate: number; averageScore: number }[];
  t: ReturnType<typeof useTranslations>;
}) {
  if (points.length === 0) {
    return <p className='text-sm text-text-secondary'>{t('student.states.noTrendData')}</p>;
  }

  return (
    <div className='space-y-3'>
      {points.map((point) => (
        <div key={point.label} className='space-y-1'>
          <div className='flex items-center justify-between gap-3 text-sm'>
            <span className='font-medium text-text-primary'>{point.label}</span>
            <span className='text-text-secondary'>
              {t('student.trend.examsCount', { count: point.totalExams })}
            </span>
          </div>
          <div className='h-2 overflow-hidden rounded-full bg-surface-tertiary'>
            <div
              className='h-full rounded-full bg-primary transition-all'
              style={{ width: `${Math.max(0, Math.min(100, point.passRate))}%` }}
            />
          </div>
          <div className='flex flex-wrap gap-3 text-xs text-text-secondary'>
            <span>{t('student.trend.passRate', { value: formatPercent(point.passRate) })}</span>
            <span>{t('student.trend.averageScore', { value: point.averageScore.toFixed(2) })}</span>
          </div>
        </div>
      ))}
    </div>
  );
}

export default function ExamsStudentReportsPage() {
  const t = useTranslations('examsReports');
  const isAr = useLocale() === 'ar';
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [draftFilters, setDraftFilters] = useState<StudentExamReportQueryDto>(createInitialFilters);
  const [filters, setFilters] = useState<StudentExamReportQueryDto>(createInitialFilters);

  const academicYearsQuery = useAcademicYearList({ page: 1, limit: 100 });
  const termsQuery = useAcademicTerms(draftFilters.academicYearId || '');
  const subjectsQuery = useSubjectList({ page: 1, limit: 100 });
  const studentsQuery = useStudentList({ page: 1, limit: 100 });

  const summaryQuery = useStudentExamSummary(selectedStudentId, filters);
  const trendQuery = useStudentExamTrend(selectedStudentId, filters);
  const historyQuery = useStudentExamHistory(selectedStudentId, filters);

  const applyFilters = () => setFilters({ ...draftFilters, page: 1 });
  const resetFilters = () => {
    const initial = createInitialFilters();
    setDraftFilters(initial);
    setFilters(initial);
  };

  const summary = summaryQuery.data?.summary;
  const pagination = historyQuery.data?.pagination;

  const kpis = useMemo(() => {
    if (!summary) return [];
    return [
      { key: 'totalExams', label: t('student.kpis.totalExams'), value: summary.totalExams },
      {
        key: 'completedExams',
        label: t('student.kpis.completedExams'),
        value: summary.completedExams,
        tone: 'info' as const,
      },
      {
        key: 'passRate',
        label: t('student.kpis.passRate'),
        value: formatPercent(summary.passRate),
        tone:
          summary.passRate >= (filters.threshold || 80)
            ? ('success' as const)
            : ('warning' as const),
      },
      {
        key: 'averageScore',
        label: t('student.kpis.averageScore'),
        value: summary.averageScore.toFixed(2),
        tone: 'default' as const,
      },
    ];
  }, [filters.threshold, summary, t]);

  const onPageChange = (nextPage: number) => {
    if (nextPage < 1) return;
    setFilters((prev) => ({ ...prev, page: nextPage }));
  };

  const studentOptions = [
    { value: '', label: t('student.filters.selectStudent') },
    ...((studentsQuery.data?.data || []).map((student) => ({
      value: student.id,
      label: student.user?.fullName || student.user?.nameAr || student.id,
    })) ?? []),
  ];

  return (
    <div className='space-y-6'>
      <div className='space-y-2'>
        <h1 className='text-2xl font-bold tracking-tight text-text-primary'>{t('student.title')}</h1>
        <p className='text-sm text-text-secondary'>{t('student.description')}</p>
      </div>

      <SectionCard title={t('student.filters.title')} description={t('student.filters.description')}>
        <div className='grid gap-4 lg:grid-cols-4'>
          <Select
            label={t('student.filters.student')}
            options={studentOptions}
            value={selectedStudentId}
            onChange={(value) => setSelectedStudentId(value || '')}
          />

          <div className='space-y-1.5'>
            <label className='form-label'>{t('student.filters.dateFrom')}</label>
            <Input
              type='date'
              value={draftFilters.dateFrom}
              onChange={(event) =>
                setDraftFilters((prev) => ({ ...prev, dateFrom: event.target.value }))
              }
            />
          </div>

          <div className='space-y-1.5'>
            <label className='form-label'>{t('student.filters.dateTo')}</label>
            <Input
              type='date'
              value={draftFilters.dateTo}
              onChange={(event) =>
                setDraftFilters((prev) => ({ ...prev, dateTo: event.target.value }))
              }
            />
          </div>

          <Select
            label={t('student.filters.academicYear')}
            options={[
              { value: '', label: t('student.filters.allAcademicYears') },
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
            label={t('student.filters.term')}
            options={[
              { value: '', label: t('student.filters.allTerms') },
              ...((termsQuery.data || []).map((term) => ({ value: term.id, label: term.name })) ?? []),
            ]}
            value={draftFilters.termId || ''}
            onChange={(value) => setDraftFilters((prev) => ({ ...prev, termId: value || undefined }))}
            disabled={!draftFilters.academicYearId}
          />

          <Select
            label={t('student.filters.subject')}
            options={[
              { value: '', label: t('student.filters.allSubjects') },
              ...((subjectsQuery.data?.data || []).map((subject) => ({
                value: subject.id,
                label: subject.name,
              })) ?? []),
            ]}
            value={draftFilters.subjectId || ''}
            onChange={(value) => setDraftFilters((prev) => ({ ...prev, subjectId: value || undefined }))}
          />

          <Select
            label={t('student.filters.examType')}
            options={[
              { value: '', label: t('student.filters.allTypes') },
              { value: ExamType.CHECK_TEST, label: t('examTypes.CheckTest') },
              { value: ExamType.MID_TERM, label: t('examTypes.MidTerm') },
              { value: ExamType.FINAL, label: t('examTypes.Final') },
              { value: ExamType.QUIZ, label: t('examTypes.Quiz') },
            ]}
            value={draftFilters.examType || ''}
            onChange={(value) =>
              setDraftFilters((prev) => ({
                ...prev,
                examType: (value || undefined) as StudentExamReportQueryDto['examType'],
              }))
            }
          />

          <Select
            label={t('student.filters.status')}
            options={[
              { value: '', label: t('student.filters.allStatuses') },
              { value: 'UPCOMING', label: t('statuses.UPCOMING') },
              { value: 'COMPLETED', label: t('statuses.COMPLETED') },
            ]}
            value={draftFilters.status || ''}
            onChange={(value) =>
              setDraftFilters((prev) => ({
                ...prev,
                status: (value || undefined) as ExamOverviewStatus | undefined,
              }))
            }
          />

          <Select
            label={t('student.filters.timeGrain')}
            options={[
              { value: 'day', label: t('timeGrain.day') },
              { value: 'week', label: t('timeGrain.week') },
              { value: 'month', label: t('timeGrain.month') },
            ]}
            value={draftFilters.timeGrain || 'day'}
            onChange={(value) =>
              setDraftFilters((prev) => ({ ...prev, timeGrain: value as StudentExamReportQueryDto['timeGrain'] }))
            }
          />

          <Select
            label={t('student.filters.sortBy')}
            options={[
              { value: 'examDate', label: t('student.sort.examDate') },
              { value: 'score', label: t('student.sort.score') },
              { value: 'status', label: t('student.sort.status') },
              { value: 'examType', label: t('student.sort.examType') },
            ]}
            value={draftFilters.sortBy || 'examDate'}
            onChange={(value) =>
              setDraftFilters((prev) => ({ ...prev, sortBy: value as StudentExamReportQueryDto['sortBy'] }))
            }
          />
        </div>

        <div className='mt-4 flex flex-wrap gap-3'>
          <Button onClick={applyFilters} disabled={!selectedStudentId}>
            {t('actions.applyFilters')}
          </Button>
          <Button variant='outline' onClick={resetFilters}>
            {t('actions.resetFilters')}
          </Button>
        </div>
      </SectionCard>

      {!selectedStudentId ? (
        <Alert variant='info' title={t('student.states.selectStudentTitle')} message={t('student.states.selectStudentMessage')} />
      ) : null}

      {summaryQuery.error || trendQuery.error || historyQuery.error ? (
        <Alert
          variant='error'
          title={t('student.states.errorTitle')}
          message={t('student.states.errorMessage')}
        />
      ) : null}

      <ListKpiBar items={kpis} loading={summaryQuery.isLoading} />

      {summaryQuery.data?.alerts?.length ? (
        <SectionCard title={t('student.alerts.title')}>
          <div className='space-y-3'>
            {summaryQuery.data.alerts.map((alert) => (
              <Alert
                key={alert.code}
                variant={alert.level === 'critical' ? 'error' : alert.level === 'warning' ? 'warning' : 'info'}
                title={alert.code}
                message={alert.message}
              />
            ))}
          </div>
        </SectionCard>
      ) : null}

      <div className='grid gap-6 xl:grid-cols-2'>
        <SectionCard title={t('student.trend.title')} description={t('student.trend.description')}>
          {trendQuery.isLoading ? (
            <p className='text-sm text-text-secondary'>{t('student.states.loadingTrend')}</p>
          ) : (
            <TrendList points={trendQuery.data?.trend || []} t={t} />
          )}
        </SectionCard>

        <SectionCard title={t('student.summary.title')} description={t('student.summary.description')}>
          {summary ? (
            <div className='grid gap-4 md:grid-cols-2'>
              <div className='rounded-xl border border-border-light bg-surface-elevated p-4'>
                <p className='text-sm text-text-secondary'>{t('student.summary.student')}</p>
                <p className='mt-2 text-lg font-semibold text-text-primary'><StudentNameWithCode name={isAr ? summary.studentNameAr || summary.studentName : summary.studentName} code={summary.studentCode} /></p>
                {summary.className ? <p className='text-xs text-text-secondary'>{summary.className}</p> : null}
              </div>
              <div className='rounded-xl border border-border-light bg-surface-elevated p-4'>
                <p className='text-sm text-text-secondary'>{t('student.summary.completedVsUpcoming')}</p>
                <p className='mt-2 text-lg font-semibold text-text-primary'>
                  {summary.completedExams} / {summary.upcomingExams}
                </p>
              </div>
              <div className='rounded-xl border border-border-light bg-surface-elevated p-4'>
                <p className='text-sm text-text-secondary'>{t('student.summary.passFail')}</p>
                <p className='mt-2 text-lg font-semibold text-text-primary'>
                  {summary.passedCount} / {summary.failedCount}
                </p>
              </div>
              <div className='rounded-xl border border-border-light bg-surface-elevated p-4'>
                <p className='text-sm text-text-secondary'>{t('student.summary.resultCompleteness')}</p>
                <p className='mt-2 text-lg font-semibold text-text-primary'>
                  {formatPercent(summary.resultCompletenessRate)}
                </p>
              </div>
            </div>
          ) : (
            <p className='text-sm text-text-secondary'>{t('student.states.emptySummary')}</p>
          )}
        </SectionCard>
      </div>

      <SectionCard title={t('student.history.title')} description={t('student.history.description')}>
        {historyQuery.isLoading ? (
          <p className='text-sm text-text-secondary'>{t('student.states.loadingHistory')}</p>
        ) : historyQuery.data?.rows.length ? (
          <div className='space-y-4'>
            <DataTable
              data={historyQuery.data.rows}
              columns={[
                {
                  id: 'exam',
                  header: t('student.history.exam'),
                  accessor: (row: StudentExamHistoryRow) => row.examName,
                  cell: (row: StudentExamHistoryRow) => (
                    <div>
                      <p className='font-medium'>{row.examName}</p>
                      <p className='text-xs text-text-secondary'>{row.subjectName || '-'}</p>
                    </div>
                  ),
                },
                { id: 'examDate', header: t('student.history.date'), accessor: (row: StudentExamHistoryRow) => row.examDate },
                { id: 'examType', header: t('student.history.type'), accessor: (row: StudentExamHistoryRow) => t(`examTypes.${row.examType}`) },
                {
                  id: 'status',
                  header: t('student.history.status'),
                  accessor: (row: StudentExamHistoryRow) => row.status,
                  cell: (row: StudentExamHistoryRow) => (
                    <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${getStatusTone(row.status)}`}>
                      {t(`statuses.${row.status}`)}
                    </span>
                  ),
                },
                {
                  id: 'result',
                  header: t('student.history.result'),
                  accessor: (row: StudentExamHistoryRow) => row.hasResult,
                  cell: (row: StudentExamHistoryRow) => (
                    <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${getResultTone(row)}`}>
                      {!row.hasResult
                        ? t('student.history.pending')
                        : row.isPass
                          ? t('student.history.pass')
                          : t('student.history.fail')}
                    </span>
                  ),
                },
                {
                  id: 'score',
                  header: t('student.history.score'),
                  accessor: (row: StudentExamHistoryRow) => `${formatScore(row.score)} / ${row.maxScore ? formatScore(row.maxScore) : '-'}`,
                },
              ] as ColumnDef<StudentExamHistoryRow>[]}
              getRowId={(row) => row.examId}
              emptyState={{ title: t('student.states.emptyHistory') }}
              size='sm'
            />

            <div className='flex items-center justify-between gap-3'>
              <p className='text-sm text-text-secondary'>
                {t('student.history.pagination', {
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
                  {t('student.actions.previous')}
                </Button>
                <Button
                  variant='outline'
                  onClick={() => onPageChange((filters.page || 1) + 1)}
                  disabled={Boolean(pagination && (filters.page || 1) >= pagination.totalPages)}
                >
                  {t('student.actions.next')}
                </Button>
              </div>
            </div>
          </div>
        ) : (
          <p className='text-sm text-text-secondary'>{t('student.states.emptyHistory')}</p>
        )}
      </SectionCard>
    </div>
  );
}
