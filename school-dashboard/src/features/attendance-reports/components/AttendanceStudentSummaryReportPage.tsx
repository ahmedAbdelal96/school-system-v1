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
  useStudentAttendanceHistory,
  useStudentAttendanceSummary,
  useStudentAttendanceTrend,
} from '@/lib/api/hooks/use-attendance-reports';
import { useAcademicYearList } from '@/lib/api/hooks/use-academic-years';
import { useAcademicTerms as useAcademicTermsByYear } from '@/lib/api/hooks/use-academic-terms';
import { useSubjectList } from '@/lib/api/hooks/use-subjects';
import { useTeacherList } from '@/lib/api/hooks/use-teachers';
import { useTimetableList } from '@/lib/api/hooks/use-timetables';
import { useStudent } from '@/lib/api/hooks/use-students';
import type {
  AttendanceOverviewContextType,
  AttendanceStatusFilter,
  SchoolAttendanceTrendPoint,
  StudentAttendanceHistoryQueryDto,
  StudentAttendanceHistoryRow,
  StudentAttendanceHistorySortBy,
  StudentAttendanceSummaryQueryDto,
} from '@/types/attendance-reports';

type ReportViewer = 'admin' | 'teacher' | 'parent' | 'student';

function formatPercent(value: number) {
  return `${value.toFixed(1)}%`;
}

function todayString() {
  return new Date().toISOString().split('T')[0];
}

function daysAgoString(days: number) {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return date.toISOString().split('T')[0];
}

function createInitialFilters(): StudentAttendanceSummaryQueryDto {
  return {
    dateFrom: daysAgoString(29),
    dateTo: todayString(),
    timeGrain: 'day',
    threshold: 90,
  };
}

function getAlertTitle(code: string, t: ReturnType<typeof useTranslations>) {
  switch (code) {
    case 'NO_DATA':
      return t('alerts.NO_DATA.title');
    case 'ATTENDANCE_BELOW_THRESHOLD':
      return t('alerts.ATTENDANCE_BELOW_THRESHOLD.title');
    case 'ABSENCES_EXCEED_PRESENT':
      return t('alerts.ABSENCES_EXCEED_PRESENT.title');
    case 'LATE_RECORDS_PRESENT':
      return t('alerts.LATE_RECORDS_PRESENT.title');
    default:
      return code;
  }
}

function getViewerTitleKey(viewer: ReportViewer) {
  switch (viewer) {
    case 'teacher':
      return 'student.header.viewer.teacher';
    case 'parent':
      return 'student.header.viewer.parent';
    case 'student':
      return 'student.header.viewer.student';
    case 'admin':
    default:
      return 'student.header.viewer.admin';
  }
}

function getStatusLabel(
  status: StudentAttendanceHistoryRow['status'],
  t: ReturnType<typeof useTranslations>,
) {
  switch (status) {
    case 'Present':
      return t('student.status.present');
    case 'Absent':
      return t('student.status.absent');
    case 'Late':
      return t('student.status.late');
    case 'Excused':
      return t('student.status.excused');
    default:
      return t('student.status.unknown');
  }
}

function getStatusTone(status: StudentAttendanceHistoryRow['status']) {
  switch (status) {
    case 'Present':
      return 'bg-success-50 text-success-700 dark:bg-success-500/15 dark:text-success-300';
    case 'Absent':
      return 'bg-error-50 text-error-700 dark:bg-error-500/15 dark:text-error-300';
    case 'Late':
      return 'bg-warning-50 text-warning-700 dark:bg-warning-500/15 dark:text-warning-300';
    case 'Excused':
      return 'bg-info-50 text-info-700 dark:bg-info-500/15 dark:text-info-300';
    default:
      return 'bg-surface-tertiary text-text-secondary';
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
        {description ? (
          <p className='mt-1 text-sm text-text-secondary'>{description}</p>
        ) : null}
      </div>
      {children}
    </section>
  );
}

function TrendList({
  points,
  t,
}: {
  points: SchoolAttendanceTrendPoint[];
  t: ReturnType<typeof useTranslations>;
}) {
  if (points.length === 0) {
    return <p className='text-sm text-text-secondary'>{t('student.states.noTrendData')}</p>;
  }

  return (
    <div className='space-y-3'>
      {points.map((point) => (
        <div key={point.bucketKey} className='space-y-1'>
          <div className='flex items-center justify-between gap-3 text-sm'>
            <span className='font-medium text-text-primary'>{point.label}</span>
            <span className='text-text-secondary'>{formatPercent(point.attendanceRate)}</span>
          </div>
          <div className='h-2 overflow-hidden rounded-full bg-surface-tertiary'>
            <div
              className='h-full rounded-full bg-primary transition-all'
              style={{ width: `${Math.max(0, Math.min(100, point.attendanceRate))}%` }}
            />
          </div>
          <div className='flex flex-wrap gap-3 text-xs text-text-secondary'>
            <span>{t('trend.present', { count: point.presentCount })}</span>
            <span>{t('trend.absent', { count: point.absentCount })}</span>
            <span>{t('trend.late', { count: point.lateCount })}</span>
            <span>{t('trend.excused', { count: point.excusedCount })}</span>
          </div>
        </div>
      ))}
    </div>
  );
}

function HistoryTable({
  rows,
  t,
}: {
  rows: StudentAttendanceHistoryRow[];
  t: ReturnType<typeof useTranslations>;
}) {
  const columns: ColumnDef<StudentAttendanceHistoryRow>[] = [
    { id: 'recordDate', header: t('student.table.date'), accessor: (row) => row.recordDate },
    {
      id: 'contextType',
      header: t('student.table.context'),
      accessor: (row) => (row.contextType === 'CLASS_SESSION' ? t('context.classSession') : t('context.dailyMovement')),
    },
    {
      id: 'status',
      header: t('student.table.status'),
      accessor: (row) => row.status,
      cell: (row) => (
        <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${getStatusTone(row.status)}`}>
          {getStatusLabel(row.status, t)}
        </span>
      ),
    },
    { id: 'className', header: t('student.table.class'), accessor: (row) => row.className || t('student.table.notAvailable') },
    { id: 'subjectName', header: t('student.table.subject'), accessor: (row) => row.subjectName || t('student.table.notAvailable') },
    { id: 'teacherName', header: t('student.table.teacher'), accessor: (row) => row.teacherName || t('student.table.notAvailable') },
  ];

  return (
    <DataTable
      data={rows}
      columns={columns}
      getRowId={(row) => row.attendanceId}
      emptyState={{ title: t('student.states.emptyHistoryTitle'), description: t('student.states.emptyHistoryMessage') }}
      size='sm'
    />
  );
}

export default function AttendanceStudentSummaryReportPage({
  studentId,
  viewer,
}: {
  studentId: string;
  viewer: ReportViewer;
}) {
  const t = useTranslations('attendanceReports');
  const [draftFilters, setDraftFilters] =
    useState<StudentAttendanceSummaryQueryDto>(createInitialFilters);
  const [filters, setFilters] = useState<StudentAttendanceSummaryQueryDto>(createInitialFilters);
  const [historyFilters, setHistoryFilters] = useState<
    Pick<
      StudentAttendanceHistoryQueryDto,
      'page' | 'limit' | 'sortBy' | 'sortOrder' | 'attendanceStatus'
    >
  >({
    page: 1,
    limit: 15,
    sortBy: 'recordDate',
    sortOrder: 'desc',
    attendanceStatus: undefined,
  });

  const studentQuery = useStudent(studentId);
  const academicYearsQuery = useAcademicYearList({ page: 1, limit: 100 });
  const termsQuery = useAcademicTermsByYear(draftFilters.academicYearId || '');
  const subjectsQuery = useSubjectList({ page: 1, limit: 100, includeDeleted: false });
  const teachersQuery = useTeacherList({ page: 1, limit: 100 });
  const resolvedClassId =
    studentQuery.data?.classId || studentQuery.data?.class?.id || filters.classId || draftFilters.classId;
  const timetablesQuery = useTimetableList({
    page: 1,
    limit: 100,
    classId: resolvedClassId || undefined,
    academicYearId: draftFilters.academicYearId,
    termId: draftFilters.termId,
  });

  const summaryQuery = useStudentAttendanceSummary(studentId, filters);
  const trendQuery = useStudentAttendanceTrend(studentId, filters);
  const historyQuery = useStudentAttendanceHistory(studentId, {
    ...filters,
    ...historyFilters,
  });

  const summary = summaryQuery.data?.summary;
  const studentName =
    summary?.studentName ||
    studentQuery.data?.user?.fullName ||
    studentQuery.data?.user?.nameAr ||
    t('student.header.fallbackStudent');

  const kpis = useMemo(() => {
    if (!summary) return [];

    return [
      {
        key: 'overall',
        label: t('student.kpis.overallRate'),
        value: formatPercent(summary.overallAttendanceRate),
        tone: summary.isUnderThreshold ? ('warning' as const) : ('success' as const),
      },
      {
        key: 'records',
        label: t('student.kpis.totalRecords'),
        value: summary.totalRecords,
        tone: 'info' as const,
      },
      {
        key: 'absent',
        label: t('student.kpis.absentCount'),
        value: summary.absentCount,
        tone: summary.absentCount > 0 ? ('warning' as const) : ('default' as const),
      },
      {
        key: 'late',
        label: t('student.kpis.lateCount'),
        value: summary.lateCount,
        tone: summary.lateCount > 0 ? ('warning' as const) : ('default' as const),
      },
    ];
  }, [summary, t]);

  const academicYearOptions = [
    { value: '', label: t('filters.allAcademicYears') },
    ...((academicYearsQuery.data?.data || []).map((year) => ({
      value: year.id,
      label: year.name,
    })) ?? []),
  ];
  const termOptions = [
    { value: '', label: t('filters.allTerms') },
    ...((termsQuery.data || []).map((term) => ({ value: term.id, label: term.name })) ?? []),
  ];
  const subjectOptions = [
    { value: '', label: t('student.filters.allSubjects') },
    ...((subjectsQuery.data?.data || []).map((subject) => ({
      value: subject.id,
      label: subject.name,
    })) ?? []),
  ];
  const teacherOptions = [
    { value: '', label: t('student.filters.allTeachers') },
    ...((teachersQuery.data?.data || []).map((teacher) => ({
      value: teacher.id,
      label: teacher.users?.fullName || teacher.users?.nameAr || teacher.id,
    })) ?? []),
  ];
  const timetableOptions = [
    { value: '', label: t('student.filters.allTimetables') },
    ...((timetablesQuery.data?.data || []).map((timetable) => ({
      value: timetable.id,
      label: timetable.subjectName
        ? `${timetable.subjectName} - ${timetable.dayOfWeek}`
        : `${timetable.dayOfWeek} ${timetable.startTime}`,
    })) ?? []),
  ];
  const contextOptions = [
    { value: '', label: t('filters.allContexts') },
    { value: 'DAILY_MOVEMENT', label: t('context.dailyMovement') },
    { value: 'CLASS_SESSION', label: t('context.classSession') },
  ];
  const timeGrainOptions = [
    { value: 'day', label: t('timeGrain.day') },
    { value: 'week', label: t('timeGrain.week') },
    { value: 'month', label: t('timeGrain.month') },
  ];
  const historyStatusOptions = [
    { value: '', label: t('student.filters.allHistoryStatuses') },
    { value: 'Present', label: t('student.status.present') },
    { value: 'Absent', label: t('student.status.absent') },
    { value: 'Late', label: t('student.status.late') },
    { value: 'Excused', label: t('student.status.excused') },
  ];
  const historySortOptions = [
    { value: 'recordDate', label: t('student.filters.sort.recordDate') },
    { value: 'status', label: t('student.filters.sort.status') },
    { value: 'contextType', label: t('student.filters.sort.contextType') },
  ];
  const limitOptions = [
    { value: '10', label: '10' },
    { value: '15', label: '15' },
    { value: '25', label: '25' },
  ];

  const applyFilters = () => {
    setFilters({ ...draftFilters });
    setHistoryFilters((prev) => ({ ...prev, page: 1 }));
  };

  const resetFilters = () => {
    const initial = createInitialFilters();
    setDraftFilters(initial);
    setFilters(initial);
    setHistoryFilters({
      page: 1,
      limit: 15,
      sortBy: 'recordDate',
      sortOrder: 'desc',
      attendanceStatus: undefined,
    });
  };

  if (summaryQuery.isLoading && !summary) {
    return (
      <div className='space-y-4'>
        <div className='h-8 w-72 animate-pulse rounded-xl bg-surface-tertiary' />
        <div className='grid gap-4 md:grid-cols-2 xl:grid-cols-4'>
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className='h-28 animate-pulse rounded-2xl bg-surface-tertiary' />
          ))}
        </div>
      </div>
    );
  }

  if (summaryQuery.isError || !summaryQuery.data) {
    return (
      <Alert
        variant='error'
        title={t('student.states.errorTitle')}
        message={t('student.states.errorMessage')}
      />
    );
  }

  const resolvedSummary = summaryQuery.data.summary;

  return (
    <div className='space-y-6'>
      <div className='space-y-2'>
        <h1 className='text-2xl font-bold tracking-tight text-text-primary'>
          {t('student.header.title', { studentName })}
        </h1>
        {resolvedSummary.studentCode && <p className='text-sm text-text-secondary'><bdi>{resolvedSummary.studentCode}</bdi></p>}
        <p className='text-sm text-text-secondary'>
          {t(getViewerTitleKey(viewer), {
            className: resolvedSummary.className || t('student.header.noClass'),
            gradeLevel: resolvedSummary.gradeLevelName || t('student.header.noGradeLevel'),
          })}
        </p>
      </div>

      <SectionCard
        title={t('student.filters.title')}
        description={t('student.filters.description')}
      >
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
            options={academicYearOptions}
            value={draftFilters.academicYearId || ''}
            onChange={(value) =>
              setDraftFilters((prev) => ({
                ...prev,
                academicYearId: value || undefined,
                termId: undefined,
                timetableId: undefined,
              }))
            }
          />

          <Select
            label={t('filters.term')}
            options={termOptions}
            value={draftFilters.termId || ''}
            onChange={(value) =>
              setDraftFilters((prev) => ({
                ...prev,
                termId: value || undefined,
                timetableId: undefined,
              }))
            }
            disabled={!draftFilters.academicYearId}
          />

          <Select
            label={t('filters.contextType')}
            options={contextOptions}
            value={draftFilters.contextType || ''}
            onChange={(value) =>
              setDraftFilters((prev) => ({
                ...prev,
                contextType: (value || undefined) as AttendanceOverviewContextType | undefined,
              }))
            }
          />

          <Select
            label={t('filters.timeGrain')}
            options={timeGrainOptions}
            value={draftFilters.timeGrain || 'day'}
            onChange={(value) =>
              setDraftFilters((prev) => ({
                ...prev,
                timeGrain: (value || 'day') as StudentAttendanceSummaryQueryDto['timeGrain'],
              }))
            }
          />

          <Select
            label={t('student.filters.subject')}
            options={subjectOptions}
            value={draftFilters.subjectId || ''}
            onChange={(value) =>
              setDraftFilters((prev) => ({
                ...prev,
                subjectId: value || undefined,
                timetableId: undefined,
              }))
            }
          />

          <Select
            label={t('student.filters.teacher')}
            options={teacherOptions}
            value={draftFilters.teacherId || ''}
            onChange={(value) =>
              setDraftFilters((prev) => ({
                ...prev,
                teacherId: value || undefined,
                timetableId: undefined,
              }))
            }
          />

          <Select
            label={t('student.filters.timetable')}
            options={timetableOptions}
            value={draftFilters.timetableId || ''}
            onChange={(value) =>
              setDraftFilters((prev) => ({ ...prev, timetableId: value || undefined }))
            }
            disabled={!resolvedClassId}
          />

          <div className='space-y-1.5'>
            <label className='form-label'>{t('student.filters.threshold')}</label>
            <Input
              type='number'
              min={1}
              max={100}
              value={draftFilters.threshold || 90}
              onChange={(event) =>
                setDraftFilters((prev) => ({
                  ...prev,
                  threshold: Number(event.target.value) || 90,
                }))
              }
            />
          </div>
        </div>

        <div className='mt-4 flex flex-wrap gap-3'>
          <Button onClick={applyFilters}>{t('actions.applyFilters')}</Button>
          <Button variant='outline' onClick={resetFilters}>
            {t('actions.resetFilters')}
          </Button>
        </div>
      </SectionCard>

      {summaryQuery.data.alerts?.length ? (
        <div className='grid gap-3'>
          {summaryQuery.data.alerts.map((alert) => (
            <Alert
              key={alert.code}
              variant={
                alert.level === 'critical'
                  ? 'error'
                  : alert.level === 'warning'
                    ? 'warning'
                    : 'info'
              }
              title={getAlertTitle(alert.code, t)}
              message={alert.message}
            />
          ))}
        </div>
      ) : null}

      <ListKpiBar items={kpis} />

      <div className='grid gap-6 xl:grid-cols-[1.1fr_0.9fr]'>
        <SectionCard
          title={t('student.summary.title')}
          description={t('student.summary.description')}
        >
          <div className='grid gap-4 sm:grid-cols-2 xl:grid-cols-4'>
            <div className='rounded-xl border border-border-light bg-surface-elevated p-4'>
              <p className='text-sm text-text-secondary'>{t('student.summary.presentCount')}</p>
              <p className='mt-2 text-2xl font-semibold text-text-primary'>
                {resolvedSummary.presentCount}
              </p>
            </div>
            <div className='rounded-xl border border-border-light bg-surface-elevated p-4'>
              <p className='text-sm text-text-secondary'>{t('student.summary.absentCount')}</p>
              <p className='mt-2 text-2xl font-semibold text-text-primary'>
                {resolvedSummary.absentCount}
              </p>
            </div>
            <div className='rounded-xl border border-border-light bg-surface-elevated p-4'>
              <p className='text-sm text-text-secondary'>{t('student.summary.lateCount')}</p>
              <p className='mt-2 text-2xl font-semibold text-text-primary'>
                {resolvedSummary.lateCount}
              </p>
            </div>
            <div className='rounded-xl border border-border-light bg-surface-elevated p-4'>
              <p className='text-sm text-text-secondary'>{t('student.summary.lastAttendance')}</p>
              <p className='mt-2 text-lg font-semibold text-text-primary'>
                {resolvedSummary.lastAttendanceDate || t('student.summary.noAttendance')}
              </p>
            </div>
          </div>
        </SectionCard>

        <SectionCard title={t('student.trend.title')} description={t('student.trend.description')}>
          {trendQuery.isLoading ? (
            <p className='text-sm text-text-secondary'>{t('student.states.loadingTrend')}</p>
          ) : trendQuery.isError || !trendQuery.data ? (
            <Alert
              variant='warning'
              title={t('student.states.trendErrorTitle')}
              message={t('student.states.trendError')}
            />
          ) : (
            <TrendList points={trendQuery.data.trend} t={t} />
          )}
        </SectionCard>
      </div>

      <SectionCard
        title={t('student.history.title')}
        description={t('student.history.description')}
      >
        <div className='mb-4 grid gap-4 lg:grid-cols-4'>
          <Select
            label={t('student.filters.historyStatus')}
            options={historyStatusOptions}
            value={historyFilters.attendanceStatus || ''}
            onChange={(value) =>
              setHistoryFilters((prev) => ({
                ...prev,
                page: 1,
                attendanceStatus: (value || undefined) as AttendanceStatusFilter | undefined,
              }))
            }
          />

          <Select
            label={t('student.filters.historySort')}
            options={historySortOptions}
            value={historyFilters.sortBy || 'recordDate'}
            onChange={(value) =>
              setHistoryFilters((prev) => ({
                ...prev,
                page: 1,
                sortBy: (value || 'recordDate') as StudentAttendanceHistorySortBy,
              }))
            }
          />

          <Select
            label={t('student.filters.historySortOrder')}
            options={[
              { value: 'asc', label: t('student.filters.sortOrder.asc') },
              { value: 'desc', label: t('student.filters.sortOrder.desc') },
            ]}
            value={historyFilters.sortOrder || 'desc'}
            onChange={(value) =>
              setHistoryFilters((prev) => ({
                ...prev,
                page: 1,
                sortOrder: (value || 'desc') as StudentAttendanceHistoryQueryDto['sortOrder'],
              }))
            }
          />

          <Select
            label={t('student.filters.pageSize')}
            options={limitOptions}
            value={String(historyFilters.limit || 15)}
            onChange={(value) =>
              setHistoryFilters((prev) => ({
                ...prev,
                page: 1,
                limit: Number(value) || 15,
              }))
            }
          />
        </div>

        {historyQuery.isLoading ? (
          <p className='text-sm text-text-secondary'>{t('student.states.loadingHistory')}</p>
        ) : historyQuery.isError || !historyQuery.data ? (
          <Alert
            variant='warning'
            title={t('student.states.historyErrorTitle')}
            message={t('student.states.historyError')}
          />
        ) : historyQuery.data.rows.length === 0 ? (
          <Alert
            variant='info'
            title={t('student.states.emptyHistoryTitle')}
            message={t('student.states.emptyHistoryMessage')}
          />
        ) : (
          <>
            <HistoryTable rows={historyQuery.data.rows} t={t} />

            <div className='mt-4 flex flex-wrap items-center justify-between gap-3 text-sm text-text-secondary'>
              <span>
                {t('student.history.pagination', {
                  page: historyQuery.data.pagination.page,
                  totalPages: historyQuery.data.pagination.totalPages || 1,
                  total: historyQuery.data.pagination.total,
                })}
              </span>

              <div className='flex items-center gap-2'>
                <Button
                  variant='outline'
                  size='sm'
                  disabled={(historyFilters.page || 1) <= 1}
                  onClick={() =>
                    setHistoryFilters((prev) => ({
                      ...prev,
                      page: Math.max(1, (prev.page || 1) - 1),
                    }))
                  }
                >
                  {t('student.history.previous')}
                </Button>
                <Button
                  variant='outline'
                  size='sm'
                  disabled={
                    (historyFilters.page || 1) >=
                    Math.max(1, historyQuery.data.pagination.totalPages)
                  }
                  onClick={() =>
                    setHistoryFilters((prev) => ({
                      ...prev,
                      page: (prev.page || 1) + 1,
                    }))
                  }
                >
                  {t('student.history.next')}
                </Button>
              </div>
            </div>
          </>
        )}
      </SectionCard>
    </div>
  );
}
