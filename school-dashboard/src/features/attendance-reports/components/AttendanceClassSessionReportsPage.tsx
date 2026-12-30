'use client';

import { StudentNameWithCode } from '@/components/common/StudentNameWithCode';

import { useMemo, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import Alert from '@/components/ui/alert/Alert';
import Button from '@/components/ui/button/Button';
import Select from '@/components/form/Select';
import AsyncFilterCombobox from '@/components/form/AsyncFilterCombobox';
import { searchClassOptions, searchSubjectOptions, searchTeacherOptions } from '@/lib/api/entity-lookups';
import Input from '@/components/ui/input';
import ListKpiBar from '@/components/ui/kpi/ListKpiBar';
import { DataTable } from '@/components/ui/data-table/DataTable';
import type { ColumnDef } from '@/components/ui/data-table/types';
import { Link } from '@/i18n/navigation';
import { useAllAcademicYears } from '@/lib/api/hooks/use-academic-years';
import { useAcademicTerms as useAcademicTermsByYear } from '@/lib/api/hooks/use-academic-terms';
import { useAllGradeLevels } from '@/lib/api/hooks/use-grade-levels';
import { useAllTimetables } from '@/lib/api/hooks/use-timetables';
import {
  useClassSessionByTimetable,
  useClassSessionMarkingCompletion,
  useClassSessionStudents,
  useClassSessionSummary,
} from '@/lib/api/hooks/use-attendance-reports';
import type {
  AttendanceStatusFilter,
  ClassSessionReportQueryDto,
  ClassSessionStudentRow,
  ClassSessionStudentsQueryDto,
  ClassSessionStudentSortBy,
  ClassSessionTimetableRow,
  ClassSessionTimetableSortBy,
} from '@/types/attendance-reports';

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

function getClassSessionAlertTitle(code: string, t: ReturnType<typeof useTranslations>) {
  switch (code) {
    case 'NO_DATA':
      return t('alerts.NO_DATA.title');
    case 'MARKING_COVERAGE_BELOW_THRESHOLD':
      return t('classSession.states.markingCoverageBelowThreshold');
    case 'UNMARKED_SESSIONS_PRESENT':
      return t('classSession.states.unmarkedSessionsPresent');
    case 'UNMARKED_STUDENTS_PRESENT':
      return t('classSession.states.unmarkedStudentsPresent');
    default:
      return code;
  }
}

function createInitialFilters(): ClassSessionReportQueryDto {
  return {
    dateFrom: daysAgoString(29),
    dateTo: todayString(),
    timeGrain: 'day',
    threshold: 90,
    page: 1,
    limit: 20,
    sortBy: 'coverageRate',
    sortOrder: 'desc',
  };
}

function createStudentFilters(dateTo: string): Pick<
  ClassSessionStudentsQueryDto,
  'sessionDate' | 'page' | 'limit' | 'sortBy' | 'sortOrder' | 'attendanceStatus'
> {
  return {
    sessionDate: dateTo,
    page: 1,
    limit: 20,
    sortBy: 'studentName',
    sortOrder: 'asc',
    attendanceStatus: undefined,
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

function TimetableTable({
  rows,
  t,
  actionLabel,
  onInspect,
}: {
  rows: ClassSessionTimetableRow[];
  t: ReturnType<typeof useTranslations>;
  actionLabel: string;
  onInspect?: (row: ClassSessionTimetableRow) => void;
}) {
  const columns: ColumnDef<ClassSessionTimetableRow>[] = [
    { id: 'className', header: t('classSession.table.class'), accessor: (row) => row.className || '-', className: 'font-medium' },
    { id: 'subjectName', header: t('classSession.table.subject'), accessor: (row) => row.subjectName || '-' },
    { id: 'teacherName', header: t('classSession.table.teacher'), accessor: (row) => row.teacherName || '-' },
    { id: 'slot', header: t('classSession.table.slot'), accessor: (row) => [row.dayOfWeek, row.startTime, row.endTime].filter(Boolean).join(' • ') || '-' },
    { id: 'coverageRate', header: t('classSession.table.coverage'), accessor: (row) => formatPercent(row.coverageRate) },
    {
      id: 'sessions',
      header: t('classSession.table.sessions'),
      accessor: (row) =>
        t('classSession.table.sessionCounts', {
          marked: row.markedSessions,
          scheduled: row.scheduledSessions,
        }),
    },
    { id: 'latestMarkedDate', header: t('classSession.table.latestMarkedDate'), accessor: (row) => row.latestMarkedDate || '-' },
    {
      id: 'actions',
      header: t('classSession.table.actions'),
      accessor: (row) => row.timetableId,
      cell: (row) =>
        onInspect ? (
          <Button size='sm' variant='outline' onClick={() => onInspect(row)}>
            {actionLabel}
          </Button>
        ) : (
          <span className='text-text-secondary'>-</span>
        ),
    },
  ];

  return (
    <DataTable
      printTitle={t('classSession.byTimetable.title')}
      data={rows}
      columns={columns}
      getRowId={(row) => row.timetableId}
      emptyState={{ title: t('classSession.states.emptyTimetablesTitle'), description: t('classSession.states.emptyTimetablesMessage') }}
      size='sm'
    />
  );
}

function StudentTable({
  rows,
  t,
}: {
  rows: ClassSessionStudentRow[];
  t: ReturnType<typeof useTranslations>;
}) {
  const columns: ColumnDef<ClassSessionStudentRow>[] = [
    { id: 'studentName', header: t('classSession.studentsTable.student'), accessor: (row) => row.studentName, cell: (row) => <StudentNameWithCode name={row.studentName} code={row.studentCode} />, className: 'font-medium' },
    {
      id: 'status',
      header: t('classSession.studentsTable.status'),
      accessor: (row) =>
        row.status
          ? t(`student.status.${row.status.toLowerCase()}`)
          : t('classSession.studentsTable.unmarked'),
    },
    {
      id: 'isMarked',
      header: t('classSession.studentsTable.marked'),
      accessor: (row) => row.isMarked,
      cell: (row) => (
        <span
          className={
            row.isMarked
              ? 'rounded-full bg-success-50 px-2.5 py-1 text-xs font-medium text-success-700 dark:bg-success-500/15 dark:text-success-300'
              : 'rounded-full bg-warning-50 px-2.5 py-1 text-xs font-medium text-warning-700 dark:bg-warning-500/15 dark:text-warning-300'
          }
        >
          {row.isMarked
            ? t('classSession.studentsTable.markedYes')
            : t('classSession.studentsTable.markedNo')}
        </span>
      ),
    },
    { id: 'recordTimestamp', header: t('classSession.studentsTable.recordedAt'), accessor: (row) => row.recordTimestamp || '-' },
    {
      id: 'actions',
      header: t('classSession.studentsTable.actions'),
      accessor: (row) => row.studentId,
      cell: (row) => (
        <Link
          href={`/admin/reports/attendance/students/${row.studentId}`}
          className='text-primary underline-offset-4 hover:underline'
        >
          {t('classSession.studentsTable.viewStudent')}
        </Link>
      ),
    },
  ];

  return (
    <DataTable
      printTitle={t('classSession.students.title')}
      data={rows}
      columns={columns}
      getRowId={(row) => row.studentId}
      emptyState={{ title: t('classSession.states.emptyStudentsTitle'), description: t('classSession.states.emptyStudentsMessage') }}
      size='sm'
    />
  );
}

export default function AttendanceClassSessionReportsPage() {
  const t = useTranslations('attendanceReports');
  const isAr = useLocale().startsWith('ar');
  const [draftFilters, setDraftFilters] = useState<ClassSessionReportQueryDto>(createInitialFilters);
  const [filters, setFilters] = useState<ClassSessionReportQueryDto>(createInitialFilters);
  const [studentFilters, setStudentFilters] = useState(createStudentFilters(createInitialFilters().dateTo));

  const academicYearsQuery = useAllAcademicYears();
  const termsQuery = useAcademicTermsByYear(draftFilters.academicYearId || '');
  const gradeLevelsQuery = useAllGradeLevels({ includeDeleted: false });
  const timetablesQuery = useAllTimetables({
    academicYearId: draftFilters.academicYearId,
    termId: draftFilters.termId,
    classId: draftFilters.classId,
  });

  const summaryQuery = useClassSessionSummary(filters);
  const byTimetableQuery = useClassSessionByTimetable(filters);
  const markingQuery = useClassSessionMarkingCompletion(filters);
  const studentsQuery = useClassSessionStudents({
    schoolId: filters.schoolId,
    academicYearId: filters.academicYearId,
    termId: filters.termId,
    gradeLevelId: filters.gradeLevelId,
    classId: filters.classId,
    subjectId: filters.subjectId,
    teacherId: filters.teacherId,
    timetableId: filters.timetableId || '',
    timeGrain: filters.timeGrain,
    threshold: filters.threshold,
    dateFrom: filters.dateFrom,
    dateTo: filters.dateTo,
    page: studentFilters.page,
    limit: studentFilters.limit,
    sortBy: studentFilters.sortBy,
    sortOrder: studentFilters.sortOrder,
    attendanceStatus: studentFilters.attendanceStatus,
    sessionDate: studentFilters.sessionDate,
  });

  const summary = summaryQuery.data?.summary;

  const kpis = useMemo(() => {
    if (!summary) return [];

    return [
      {
        key: 'coverage',
        label: t('classSession.kpis.coverageRate'),
        value: formatPercent(summary.coverageRate),
        tone: summary.coverageRate >= (filters.threshold || 90) ? ('success' as const) : ('warning' as const),
      },
      {
        key: 'scheduled',
        label: t('classSession.kpis.scheduledSessions'),
        value: summary.totalScheduledSessions,
        tone: 'info' as const,
      },
      {
        key: 'marked',
        label: t('classSession.kpis.markedSessions'),
        value: summary.markedSessions,
        tone: 'default' as const,
      },
      {
        key: 'unmarked',
        label: t('classSession.kpis.unmarkedSessions'),
        value: summary.unmarkedSessions,
        tone: summary.unmarkedSessions > 0 ? ('warning' as const) : ('success' as const),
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
  const gradeLevelOptions = [
    { value: '', label: t('filters.allGradeLevels') },
    ...((gradeLevelsQuery.data?.data || []).map((level) => ({ value: level.id, label: level.name })) ?? []),
  ];
  const timetableOptions = [
    { value: '', label: t('classSession.filters.allTimetables') },
    ...((timetablesQuery.data?.data || []).map((timetable) => ({
      value: timetable.id,
      label: timetable.subjectName
        ? `${timetable.subjectName} - ${timetable.dayOfWeek}`
        : `${timetable.dayOfWeek} ${timetable.startTime}`,
    })) ?? []),
  ];
  const sortOptions = [
    { value: 'coverageRate', label: t('classSession.sort.coverageRate') },
    { value: 'markedSessions', label: t('classSession.sort.markedSessions') },
    { value: 'scheduledSessions', label: t('classSession.sort.scheduledSessions') },
    { value: 'subjectName', label: t('classSession.sort.subjectName') },
    { value: 'teacherName', label: t('classSession.sort.teacherName') },
    { value: 'className', label: t('classSession.sort.className') },
    { value: 'latestMarkedDate', label: t('classSession.sort.latestMarkedDate') },
  ];
  const studentSortOptions = [
    { value: 'studentName', label: t('classSession.studentsSort.studentName') },
    { value: 'status', label: t('classSession.studentsSort.status') },
    { value: 'isMarked', label: t('classSession.studentsSort.isMarked') },
  ];
  const studentStatusOptions = [
    { value: '', label: t('classSession.filters.allStudentStatuses') },
    { value: 'Present', label: t('student.status.present') },
    { value: 'Absent', label: t('student.status.absent') },
    { value: 'Late', label: t('student.status.late') },
    { value: 'Excused', label: t('student.status.excused') },
  ];

  const applyFilters = () => {
    setFilters({ ...draftFilters, page: 1 });
    setStudentFilters((prev) => ({ ...prev, page: 1 }));
  };

  const resetFilters = () => {
    const initial = createInitialFilters();
    setDraftFilters(initial);
    setFilters(initial);
    setStudentFilters(createStudentFilters(initial.dateTo));
  };

  const inspectLatest = (row: ClassSessionTimetableRow) => {
    setDraftFilters((prev) => ({ ...prev, timetableId: row.timetableId }));
    setFilters((prev) => ({ ...prev, timetableId: row.timetableId }));
    setStudentFilters((prev) => ({
      ...prev,
      sessionDate: row.latestMarkedDate || prev.sessionDate || filters.dateTo,
      page: 1,
    }));
  };

  return (
    <div className='space-y-6'>
      <header className='space-y-2'>
        <h1 className='text-2xl font-semibold text-text-primary'>{t('classSession.title')}</h1>
        <p className='text-sm text-text-secondary'>{t('classSession.description')}</p>
      </header>

      <SectionCard title={t('classSession.filters.title')} description={t('classSession.filters.description')}>
        <div className='grid gap-4 md:grid-cols-2 xl:grid-cols-4'>
          <div>
            <label className='mb-1.5 block text-sm font-medium text-text-secondary'>{t('filters.dateFrom')}</label>
            <Input type='date' value={draftFilters.dateFrom} onChange={(e) => setDraftFilters((prev) => ({ ...prev, dateFrom: e.target.value }))} />
          </div>
          <div>
            <label className='mb-1.5 block text-sm font-medium text-text-secondary'>{t('filters.dateTo')}</label>
            <Input type='date' value={draftFilters.dateTo} onChange={(e) => setDraftFilters((prev) => ({ ...prev, dateTo: e.target.value }))} />
          </div>
          <Select label={t('filters.academicYear')} options={academicYearOptions} value={draftFilters.academicYearId || ''} onChange={(value) => setDraftFilters((prev) => ({ ...prev, academicYearId: value || undefined, termId: undefined }))} />
          <Select label={t('filters.term')} options={termOptions} value={draftFilters.termId || ''} onChange={(value) => setDraftFilters((prev) => ({ ...prev, termId: value || undefined }))} disabled={!draftFilters.academicYearId} />
          <Select label={t('filters.gradeLevel')} options={gradeLevelOptions} value={draftFilters.gradeLevelId || ''} onChange={(value) => setDraftFilters((prev) => ({ ...prev, gradeLevelId: value || undefined, classId: undefined }))} />
          <AsyncFilterCombobox
            label={t('filters.class')}
            value={draftFilters.classId || ''}
            placeholder={t('filters.allClasses')}
            searchPlaceholder={isAr ? 'ابحث بالاسم أو الكود...' : 'Search by name or code...'}
            minChars={1}
            loadOptions={(search) => searchClassOptions(search, isAr, { gradeLevelId: draftFilters.gradeLevelId })}
            onChange={(value) => setDraftFilters((prev) => ({ ...prev, classId: value || undefined }))}
          />
          <AsyncFilterCombobox
            label={t('classSession.filters.subject')}
            value={draftFilters.subjectId || ''}
            placeholder={t('classSession.filters.allSubjects')}
            searchPlaceholder={isAr ? 'ابحث بالاسم أو الكود...' : 'Search by name or code...'}
            minChars={1}
            loadOptions={(search) => searchSubjectOptions(search, isAr, { includeDeleted: false })}
            onChange={(value) => setDraftFilters((prev) => ({ ...prev, subjectId: value || undefined }))}
          />
          <AsyncFilterCombobox
            label={t('classSession.filters.teacher')}
            value={draftFilters.teacherId || ''}
            placeholder={t('classSession.filters.allTeachers')}
            searchPlaceholder={isAr ? 'ابحث بالاسم أو الكود...' : 'Search by name or code...'}
            minChars={1}
            loadOptions={(search) => searchTeacherOptions(search, isAr)}
            onChange={(value) => setDraftFilters((prev) => ({ ...prev, teacherId: value || undefined }))}
          />
          <Select label={t('classSession.filters.timetable')} options={timetableOptions} value={draftFilters.timetableId || ''} onChange={(value) => setDraftFilters((prev) => ({ ...prev, timetableId: value || undefined }))} />
          <Select label={t('classSession.filters.sortBy')} options={sortOptions} value={draftFilters.sortBy || 'coverageRate'} onChange={(value) => setDraftFilters((prev) => ({ ...prev, sortBy: (value || 'coverageRate') as ClassSessionTimetableSortBy }))} />
          <div>
            <label className='mb-1.5 block text-sm font-medium text-text-secondary'>{t('classSession.filters.threshold')}</label>
            <Input
              type='number'
              min={1}
              max={100}
              value={draftFilters.threshold || 90}
              onChange={(e) => setDraftFilters((prev) => ({ ...prev, threshold: Number(e.target.value) || 90 }))}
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

      {summaryQuery.isLoading ? (
        <SectionCard title={t('classSession.summary.title')} description={t('classSession.summary.description')}>
          <p className='text-sm text-text-secondary'>{t('classSession.states.loading')}</p>
        </SectionCard>
      ) : summaryQuery.isError || !summary ? (
        <Alert
          variant='warning'
          title={t('classSession.states.errorTitle')}
          message={t('classSession.states.errorMessage')}
        />
      ) : (
        <>
          {summaryQuery.data?.alerts?.length ? (
            <div className='grid gap-3'>
              {summaryQuery.data?.alerts?.map((alert) => (
                <Alert
                  key={alert.code}
                  variant={alert.level === 'critical' ? 'error' : alert.level === 'warning' ? 'warning' : 'info'}
                  title={getClassSessionAlertTitle(alert.code, t)}
                  message={alert.message}
                />
              ))}
            </div>
          ) : null}

          <ListKpiBar items={kpis} />

          <SectionCard title={t('classSession.summary.title')} description={t('classSession.summary.description')}>
            <div className='grid gap-4 md:grid-cols-2 xl:grid-cols-4'>
              <div className='rounded-xl border border-border-light bg-surface-elevated p-4'>
                <p className='text-sm text-text-secondary'>{t('classSession.summary.presentCount')}</p>
                <p className='mt-2 text-2xl font-semibold text-text-primary'>{summary.presentCount}</p>
              </div>
              <div className='rounded-xl border border-border-light bg-surface-elevated p-4'>
                <p className='text-sm text-text-secondary'>{t('classSession.summary.absentCount')}</p>
                <p className='mt-2 text-2xl font-semibold text-text-primary'>{summary.absentCount}</p>
              </div>
              <div className='rounded-xl border border-border-light bg-surface-elevated p-4'>
                <p className='text-sm text-text-secondary'>{t('classSession.summary.lateCount')}</p>
                <p className='mt-2 text-2xl font-semibold text-text-primary'>{summary.lateCount}</p>
              </div>
              <div className='rounded-xl border border-border-light bg-surface-elevated p-4'>
                <p className='text-sm text-text-secondary'>{t('classSession.summary.excusedCount')}</p>
                <p className='mt-2 text-2xl font-semibold text-text-primary'>{summary.excusedCount}</p>
              </div>
            </div>
          </SectionCard>
        </>
      )}

      <SectionCard title={t('classSession.byTimetable.title')} description={t('classSession.byTimetable.description')}>
        {byTimetableQuery.isLoading ? (
          <p className='text-sm text-text-secondary'>{t('classSession.states.loadingTimetables')}</p>
        ) : byTimetableQuery.isError || !byTimetableQuery.data ? (
          <Alert
            variant='warning'
            title={t('classSession.states.timetableErrorTitle')}
            message={t('classSession.states.timetableErrorMessage')}
          />
        ) : byTimetableQuery.data.rows.length === 0 ? (
          <Alert
            variant='info'
            title={t('classSession.states.emptyTimetablesTitle')}
            message={t('classSession.states.emptyTimetablesMessage')}
          />
        ) : (
          <>
            <TimetableTable
              rows={byTimetableQuery.data.rows}
              t={t}
              actionLabel={t('classSession.table.inspectLatest')}
              onInspect={inspectLatest}
            />
            <div className='mt-4 flex items-center justify-between gap-3 text-sm text-text-secondary'>
              <span>
                {t('classSession.pagination', {
                  page: byTimetableQuery.data.pagination.page,
                  totalPages: byTimetableQuery.data.pagination.totalPages || 1,
                  total: byTimetableQuery.data.pagination.total,
                })}
              </span>
              <div className='flex gap-2'>
                <Button
                  size='sm'
                  variant='outline'
                  disabled={(filters.page || 1) <= 1}
                  onClick={() =>
                    setFilters((prev) => ({ ...prev, page: Math.max(1, (prev.page || 1) - 1) }))
                  }
                >
                  {t('classSession.previous')}
                </Button>
                <Button
                  size='sm'
                  variant='outline'
                  disabled={
                    (filters.page || 1) >=
                    Math.max(1, byTimetableQuery.data.pagination.totalPages)
                  }
                  onClick={() => setFilters((prev) => ({ ...prev, page: (prev.page || 1) + 1 }))}
                >
                  {t('classSession.next')}
                </Button>
              </div>
            </div>
          </>
        )}
      </SectionCard>

      <SectionCard
        title={t('classSession.markingCompletion.title')}
        description={t('classSession.markingCompletion.description')}
      >
        {markingQuery.isLoading ? (
          <p className='text-sm text-text-secondary'>{t('classSession.states.loadingMarking')}</p>
        ) : markingQuery.isError || !markingQuery.data ? (
          <Alert
            variant='warning'
            title={t('classSession.states.markingErrorTitle')}
            message={t('classSession.states.markingErrorMessage')}
          />
        ) : markingQuery.data.rows.length === 0 ? (
          <Alert
            variant='info'
            title={t('classSession.states.emptyMarkingTitle')}
            message={t('classSession.states.emptyMarkingMessage')}
          />
        ) : (
          <TimetableTable
            rows={markingQuery.data.rows}
            t={t}
            actionLabel={t('classSession.table.inspectLatest')}
            onInspect={inspectLatest}
          />
        )}
      </SectionCard>

      <SectionCard
        title={t('classSession.students.title')}
        description={t('classSession.students.description')}
      >
        <div className='mb-4 grid gap-4 lg:grid-cols-4'>
          <Select
            label={t('classSession.filters.timetable')}
            options={timetableOptions}
            value={filters.timetableId || ''}
            onChange={(value) => setFilters((prev) => ({ ...prev, timetableId: value || undefined }))}
          />
          <div>
            <label className='mb-1.5 block text-sm font-medium text-text-secondary'>{t('classSession.filters.sessionDate')}</label>
            <Input
              type='date'
              value={studentFilters.sessionDate}
              onChange={(e) => setStudentFilters((prev) => ({ ...prev, sessionDate: e.target.value, page: 1 }))}
            />
          </div>
          <Select
            label={t('classSession.filters.studentStatus')}
            options={studentStatusOptions}
            value={studentFilters.attendanceStatus || ''}
            onChange={(value) =>
              setStudentFilters((prev) => ({
                ...prev,
                attendanceStatus: (value || undefined) as AttendanceStatusFilter | undefined,
                page: 1,
              }))
            }
          />
          <Select
            label={t('classSession.filters.studentSort')}
            options={studentSortOptions}
            value={studentFilters.sortBy || 'studentName'}
            onChange={(value) =>
              setStudentFilters((prev) => ({
                ...prev,
                sortBy: (value || 'studentName') as ClassSessionStudentSortBy,
                page: 1,
              }))
            }
          />
        </div>

        {!filters.timetableId ? (
          <Alert
            variant='info'
            title={t('classSession.states.selectSessionTitle')}
            message={t('classSession.states.selectSessionMessage')}
          />
        ) : studentsQuery.isLoading ? (
          <p className='text-sm text-text-secondary'>{t('classSession.states.loadingStudents')}</p>
        ) : studentsQuery.isError || !studentsQuery.data ? (
          <Alert
            variant='warning'
            title={t('classSession.states.studentsErrorTitle')}
            message={t('classSession.states.studentsErrorMessage')}
          />
        ) : studentsQuery.data.rows.length === 0 ? (
          <Alert
            variant='info'
            title={t('classSession.states.emptyStudentsTitle')}
            message={t('classSession.states.emptyStudentsMessage')}
          />
        ) : (
          <>
            <div className='mb-4 grid gap-4 md:grid-cols-2 xl:grid-cols-4'>
              <div className='rounded-xl border border-border-light bg-surface-elevated p-4'>
                <p className='text-sm text-text-secondary'>{t('classSession.students.summary.totalStudents')}</p>
                <p className='mt-2 text-2xl font-semibold text-text-primary'>{studentsQuery.data.summary.totalStudents}</p>
              </div>
              <div className='rounded-xl border border-border-light bg-surface-elevated p-4'>
                <p className='text-sm text-text-secondary'>{t('classSession.students.summary.markedStudents')}</p>
                <p className='mt-2 text-2xl font-semibold text-text-primary'>{studentsQuery.data.summary.markedStudents}</p>
              </div>
              <div className='rounded-xl border border-border-light bg-surface-elevated p-4'>
                <p className='text-sm text-text-secondary'>{t('classSession.students.summary.unmarkedStudents')}</p>
                <p className='mt-2 text-2xl font-semibold text-text-primary'>{studentsQuery.data.summary.unmarkedStudents}</p>
              </div>
              <div className='rounded-xl border border-border-light bg-surface-elevated p-4'>
                <p className='text-sm text-text-secondary'>{t('classSession.students.summary.coverageRate')}</p>
                <p className='mt-2 text-2xl font-semibold text-text-primary'>{formatPercent(studentsQuery.data.summary.coverageRate)}</p>
              </div>
            </div>
            <StudentTable rows={studentsQuery.data.rows} t={t} />
            <div className='mt-4 flex items-center justify-between gap-3 text-sm text-text-secondary'>
              <span>
                {t('classSession.pagination', {
                  page: studentsQuery.data.pagination.page,
                  totalPages: studentsQuery.data.pagination.totalPages || 1,
                  total: studentsQuery.data.pagination.total,
                })}
              </span>
              <div className='flex gap-2'>
                <Button
                  size='sm'
                  variant='outline'
                  disabled={(studentFilters.page || 1) <= 1}
                  onClick={() =>
                    setStudentFilters((prev) => ({
                      ...prev,
                      page: Math.max(1, (prev.page || 1) - 1),
                    }))
                  }
                >
                  {t('classSession.previous')}
                </Button>
                <Button
                  size='sm'
                  variant='outline'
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
                  {t('classSession.next')}
                </Button>
              </div>
            </div>
          </>
        )}
      </SectionCard>
    </div>
  );
}


