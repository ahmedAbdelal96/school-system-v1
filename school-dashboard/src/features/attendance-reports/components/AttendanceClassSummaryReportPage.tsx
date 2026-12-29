'use client';

import { StudentNameWithCode } from '@/components/common/StudentNameWithCode';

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
  useClassAttendanceStudents,
  useClassAttendanceSummary,
  useClassAttendanceTrend,
} from '@/lib/api/hooks/use-attendance-reports';
import { useAcademicYearList } from '@/lib/api/hooks/use-academic-years';
import { useAcademicTerms as useAcademicTermsByYear } from '@/lib/api/hooks/use-academic-terms';
import { useSubjectList } from '@/lib/api/hooks/use-subjects';
import { useTeacherList } from '@/lib/api/hooks/use-teachers';
import { useTimetableList } from '@/lib/api/hooks/use-timetables';
import { useClass } from '@/lib/api/hooks/use-classes';
import type {
  AttendanceOverviewContextType,
  ClassAttendanceStudentSortBy,
  ClassAttendanceStudentsQueryDto,
  ClassAttendanceSummaryQueryDto,
  ClassAttendanceStudentRow,
  SchoolAttendanceTrendPoint,
} from '@/types/attendance-reports';

function formatPercent(value: number) {
  return `${value.toFixed(1)}%`;
}

function todayString() {
  const today = new Date();
  return today.toISOString().split('T')[0];
}

function daysAgoString(days: number) {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return date.toISOString().split('T')[0];
}

function createInitialFilters(): ClassAttendanceSummaryQueryDto {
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
    case 'UNDER_THRESHOLD_STUDENTS':
      return t('alerts.UNDER_THRESHOLD_STUDENTS.title');
    default:
      return code;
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
    return <p className='text-sm text-text-secondary'>{t('class.states.noTrendData')}</p>;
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

function StudentsTable({
  rows,
  t,
}: {
  rows: ClassAttendanceStudentRow[];
  t: ReturnType<typeof useTranslations>;
}) {
  const columns: ColumnDef<ClassAttendanceStudentRow>[] = [
    { id: 'studentName', header: t('class.table.student'), accessor: (row) => row.studentName, cell: (row) => <StudentNameWithCode name={row.studentName} code={row.studentCode} />, className: 'font-medium' },
    { id: 'attendanceRate', header: t('class.table.rate'), accessor: (row) => formatPercent(row.attendanceRate) },
    { id: 'totalRecords', header: t('class.table.records'), accessor: (row) => row.totalRecords },
    { id: 'absentCount', header: t('class.table.absent'), accessor: (row) => row.absentCount },
    { id: 'lateCount', header: t('class.table.late'), accessor: (row) => row.lateCount },
    {
      id: 'lastAttendanceDate',
      header: t('class.table.lastAttendance'),
      accessor: (row) => row.lastAttendanceDate || t('class.table.noAttendance'),
    },
    {
      id: 'status',
      header: t('class.table.status'),
      accessor: (row) => row.isUnderThreshold,
      cell: (row) => (
        <span
          className={
            row.isUnderThreshold
              ? 'rounded-full bg-warning-50 px-2.5 py-1 text-xs font-medium text-warning-700 dark:bg-warning-500/15 dark:text-warning-300'
              : 'rounded-full bg-success-50 px-2.5 py-1 text-xs font-medium text-success-700 dark:bg-success-500/15 dark:text-success-300'
          }
        >
          {row.isUnderThreshold ? t('class.table.needsAttention') : t('class.table.onTrack')}
        </span>
      ),
    },
  ];

  return (
    <DataTable
      data={rows}
      columns={columns}
      getRowId={(row) => row.studentId}
      emptyState={{ title: t('class.states.emptyStudentsTitle'), description: t('class.states.emptyStudentsMessage') }}
      size='sm'
    />
  );
}

export default function AttendanceClassSummaryReportPage({ classId }: { classId: string }) {
  const t = useTranslations('attendanceReports');
  const [draftFilters, setDraftFilters] = useState<ClassAttendanceSummaryQueryDto>(createInitialFilters);
  const [filters, setFilters] = useState<ClassAttendanceSummaryQueryDto>(createInitialFilters);
  const [studentFilters, setStudentFilters] = useState<
    Pick<ClassAttendanceStudentsQueryDto, 'page' | 'limit' | 'sortBy' | 'sortOrder' | 'attendanceStatus'>
  >({
    page: 1,
    limit: 20,
    sortBy: 'attendanceRate',
    sortOrder: 'asc',
    attendanceStatus: undefined,
  });

  const classQuery = useClass(classId);
  const academicYearsQuery = useAcademicYearList({ page: 1, limit: 100 });
  const termsQuery = useAcademicTermsByYear(draftFilters.academicYearId || '');
  const subjectsQuery = useSubjectList({ page: 1, limit: 100, includeDeleted: false });
  const teachersQuery = useTeacherList({ page: 1, limit: 100 });
  const timetablesQuery = useTimetableList({
    page: 1,
    limit: 100,
    classId,
    academicYearId: draftFilters.academicYearId,
    termId: draftFilters.termId,
  });

  const summaryQuery = useClassAttendanceSummary(classId, filters);
  const trendQuery = useClassAttendanceTrend(classId, filters);
  const studentsQuery = useClassAttendanceStudents(classId, { ...filters, ...studentFilters });

  const summary = summaryQuery.data?.summary;
  const className = summary?.className || classQuery.data?.name || t('class.header.fallbackClass');

  const kpis = useMemo(() => {
    if (!summary) return [];

    return [
      {
        key: 'overall',
        label: t('class.kpis.overallRate'),
        value: formatPercent(summary.overallAttendanceRate),
        tone: summary.overallAttendanceRate >= (filters.threshold || 90) ? ('success' as const) : ('warning' as const),
      },
      {
        key: 'students',
        label: t('class.kpis.totalStudents'),
        value: summary.totalStudents,
        tone: 'default' as const,
      },
      {
        key: 'records',
        label: t('class.kpis.totalRecords'),
        value: summary.totalRecords,
        tone: 'info' as const,
      },
      {
        key: 'underThreshold',
        label: t('class.kpis.underThresholdStudents'),
        value: summary.underThresholdStudents,
        tone: summary.underThresholdStudents > 0 ? ('warning' as const) : ('default' as const),
      },
    ];
  }, [filters.threshold, summary, t]);

  const academicYearOptions = [
    { value: '', label: t('filters.allAcademicYears') },
    ...((academicYearsQuery.data?.data || []).map((year) => ({ value: year.id, label: year.name })) ?? []),
  ];
  const termOptions = [
    { value: '', label: t('filters.allTerms') },
    ...((termsQuery.data || []).map((term) => ({ value: term.id, label: term.name })) ?? []),
  ];
  const subjectOptions = [
    { value: '', label: t('class.filters.allSubjects') },
    ...((subjectsQuery.data?.data || []).map((subject) => ({ value: subject.id, label: subject.name })) ?? []),
  ];
  const teacherOptions = [
    { value: '', label: t('class.filters.allTeachers') },
    ...((teachersQuery.data?.data || []).map((teacher) => ({
      value: teacher.id,
      label: teacher.users?.fullName || teacher.users?.nameAr || teacher.id,
    })) ?? []),
  ];
  const timetableOptions = [
    { value: '', label: t('class.filters.allTimetables') },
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
  const studentStatusOptions = [
    { value: '', label: t('class.filters.allStudentStatuses') },
    { value: 'Absent', label: t('class.status.absent') },
    { value: 'Late', label: t('class.status.late') },
    { value: 'Present', label: t('class.status.present') },
    { value: 'Excused', label: t('class.status.excused') },
  ];
  const studentSortOptions = [
    { value: 'attendanceRate', label: t('class.filters.sort.attendanceRate') },
    { value: 'studentName', label: t('class.filters.sort.studentName') },
    { value: 'absentCount', label: t('class.filters.sort.absentCount') },
    { value: 'lateCount', label: t('class.filters.sort.lateCount') },
    { value: 'totalRecords', label: t('class.filters.sort.totalRecords') },
    { value: 'lastAttendanceDate', label: t('class.filters.sort.lastAttendanceDate') },
  ];
  const limitOptions = [
    { value: '10', label: '10' },
    { value: '20', label: '20' },
    { value: '50', label: '50' },
  ];

  const applyFilters = () => {
    setFilters({ ...draftFilters });
    setStudentFilters((prev) => ({ ...prev, page: 1 }));
  };

  const resetFilters = () => {
    const initial = createInitialFilters();
    setDraftFilters(initial);
    setFilters(initial);
    setStudentFilters({
      page: 1,
      limit: 20,
      sortBy: 'attendanceRate',
      sortOrder: 'asc',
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
        title={t('class.states.errorTitle')}
        message={t('class.states.errorMessage')}
      />
    );
  }

  const resolvedSummary = summaryQuery.data.summary;

  return (
    <div className='space-y-6'>
      <div className='space-y-2'>
        <h1 className='text-2xl font-bold tracking-tight text-text-primary'>
          {t('class.header.title', { className })}
        </h1>
        <p className='text-sm text-text-secondary'>
          {t('class.header.description', {
            gradeLevel:
              resolvedSummary.gradeLevelName || t('class.header.noGradeLevel'),
          })}
        </p>
      </div>

      <SectionCard title={t('class.filters.title')} description={t('class.filters.description')}>
        <div className='grid gap-4 lg:grid-cols-4'>
          <div className='space-y-1.5'>
            <label className='form-label'>{t('filters.dateFrom')}</label>
            <Input
              type='date'
              value={draftFilters.dateFrom}
              onChange={(event) => setDraftFilters((prev) => ({ ...prev, dateFrom: event.target.value }))}
            />
          </div>

          <div className='space-y-1.5'>
            <label className='form-label'>{t('filters.dateTo')}</label>
            <Input
              type='date'
              value={draftFilters.dateTo}
              onChange={(event) => setDraftFilters((prev) => ({ ...prev, dateTo: event.target.value }))}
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
              setDraftFilters((prev) => ({ ...prev, termId: value || undefined, timetableId: undefined }))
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
                timeGrain: (value || 'day') as ClassAttendanceSummaryQueryDto['timeGrain'],
              }))
            }
          />

          <Select
            label={t('class.filters.subject')}
            options={subjectOptions}
            value={draftFilters.subjectId || ''}
            onChange={(value) =>
              setDraftFilters((prev) => ({ ...prev, subjectId: value || undefined, timetableId: undefined }))
            }
          />

          <Select
            label={t('class.filters.teacher')}
            options={teacherOptions}
            value={draftFilters.teacherId || ''}
            onChange={(value) =>
              setDraftFilters((prev) => ({ ...prev, teacherId: value || undefined, timetableId: undefined }))
            }
          />

          <Select
            label={t('class.filters.timetable')}
            options={timetableOptions}
            value={draftFilters.timetableId || ''}
            onChange={(value) => setDraftFilters((prev) => ({ ...prev, timetableId: value || undefined }))}
          />

          <div className='space-y-1.5'>
            <label className='form-label'>{t('class.filters.threshold')}</label>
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
              variant={alert.level === 'critical' ? 'error' : alert.level === 'warning' ? 'warning' : 'info'}
              title={getAlertTitle(alert.code, t)}
              message={alert.message}
            />
          ))}
        </div>
      ) : null}

      <ListKpiBar items={kpis} />

      <div className='grid gap-6 xl:grid-cols-[1.2fr_0.8fr]'>
        <SectionCard title={t('class.summary.title')} description={t('class.summary.description')}>
          <div className='grid gap-4 sm:grid-cols-2 xl:grid-cols-4'>
            <div className='rounded-xl border border-border-light bg-surface-elevated p-4'>
              <p className='text-sm text-text-secondary'>{t('class.summary.presentCount')}</p>
              <p className='mt-2 text-2xl font-semibold text-text-primary'>{resolvedSummary.presentCount}</p>
            </div>
            <div className='rounded-xl border border-border-light bg-surface-elevated p-4'>
              <p className='text-sm text-text-secondary'>{t('class.summary.absentCount')}</p>
              <p className='mt-2 text-2xl font-semibold text-text-primary'>{resolvedSummary.absentCount}</p>
            </div>
            <div className='rounded-xl border border-border-light bg-surface-elevated p-4'>
              <p className='text-sm text-text-secondary'>{t('class.summary.lateCount')}</p>
              <p className='mt-2 text-2xl font-semibold text-text-primary'>{resolvedSummary.lateCount}</p>
            </div>
            <div className='rounded-xl border border-border-light bg-surface-elevated p-4'>
              <p className='text-sm text-text-secondary'>{t('class.summary.excusedCount')}</p>
              <p className='mt-2 text-2xl font-semibold text-text-primary'>{resolvedSummary.excusedCount}</p>
            </div>
          </div>
        </SectionCard>

        <SectionCard title={t('class.trend.title')} description={t('class.trend.description')}>
          {trendQuery.isLoading ? (
            <p className='text-sm text-text-secondary'>{t('class.states.loadingTrend')}</p>
          ) : trendQuery.isError || !trendQuery.data ? (
            <Alert
              variant='warning'
              title={t('class.states.trendErrorTitle')}
              message={t('class.states.trendError')}
            />
          ) : (
            <TrendList points={trendQuery.data.trend} t={t} />
          )}
        </SectionCard>
      </div>

      <SectionCard title={t('class.students.title')} description={t('class.students.description')}>
        <div className='mb-4 grid gap-4 lg:grid-cols-4'>
          <Select
            label={t('class.filters.studentStatus')}
            options={studentStatusOptions}
            value={studentFilters.attendanceStatus || ''}
            onChange={(value) =>
              setStudentFilters((prev) => ({
                ...prev,
                page: 1,
                attendanceStatus: (value || undefined) as ClassAttendanceStudentsQueryDto['attendanceStatus'],
              }))
            }
          />

          <Select
            label={t('class.filters.studentSort')}
            options={studentSortOptions}
            value={studentFilters.sortBy || 'attendanceRate'}
            onChange={(value) =>
              setStudentFilters((prev) => ({
                ...prev,
                page: 1,
                sortBy: (value || 'attendanceRate') as ClassAttendanceStudentSortBy,
              }))
            }
          />

          <Select
            label={t('class.filters.studentSortOrder')}
            options={[
              { value: 'asc', label: t('class.filters.sortOrder.asc') },
              { value: 'desc', label: t('class.filters.sortOrder.desc') },
            ]}
            value={studentFilters.sortOrder || 'asc'}
            onChange={(value) =>
              setStudentFilters((prev) => ({
                ...prev,
                page: 1,
                sortOrder: (value || 'asc') as ClassAttendanceStudentsQueryDto['sortOrder'],
              }))
            }
          />

          <Select
            label={t('class.filters.pageSize')}
            options={limitOptions}
            value={String(studentFilters.limit || 20)}
            onChange={(value) =>
              setStudentFilters((prev) => ({
                ...prev,
                page: 1,
                limit: Number(value) || 20,
              }))
            }
          />
        </div>

        {studentsQuery.isLoading ? (
          <p className='text-sm text-text-secondary'>{t('class.states.loadingStudents')}</p>
        ) : studentsQuery.isError || !studentsQuery.data ? (
          <Alert
            variant='warning'
            title={t('class.states.studentsErrorTitle')}
            message={t('class.states.studentsError')}
          />
        ) : studentsQuery.data.rows.length === 0 ? (
          <Alert
            variant='info'
            title={t('class.states.emptyStudentsTitle')}
            message={t('class.states.emptyStudentsMessage')}
          />
        ) : (
          <>
            <StudentsTable rows={studentsQuery.data.rows} t={t} />

            <div className='mt-4 flex flex-wrap items-center justify-between gap-3 text-sm text-text-secondary'>
              <span>
                {t('class.students.pagination', {
                  page: studentsQuery.data.pagination.page,
                  totalPages: studentsQuery.data.pagination.totalPages || 1,
                  total: studentsQuery.data.pagination.total,
                })}
              </span>

              <div className='flex items-center gap-2'>
                <Button
                  variant='outline'
                  size='sm'
                  disabled={(studentFilters.page || 1) <= 1}
                  onClick={() =>
                    setStudentFilters((prev) => ({
                      ...prev,
                      page: Math.max(1, (prev.page || 1) - 1),
                    }))
                  }
                >
                  {t('class.students.previous')}
                </Button>
                <Button
                  variant='outline'
                  size='sm'
                  disabled={
                    (studentFilters.page || 1) >=
                    Math.max(1, studentsQuery.data.pagination.totalPages)
                  }
                  onClick={() =>
                    setStudentFilters((prev) => ({
                      ...prev,
                      page: (prev.page || 1) + 1,
                    }))
                  }
                >
                  {t('class.students.next')}
                </Button>
              </div>
            </div>
          </>
        )}
      </SectionCard>
    </div>
  );
}
