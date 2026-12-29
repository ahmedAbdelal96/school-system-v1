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
  useAbsenteeismAlerts,
  useChronicAbsenceRisks,
  useLowAttendanceRisks,
  useRepeatedLatenessRisks,
} from '@/lib/api/hooks/use-attendance-reports';
import { useAcademicYearList } from '@/lib/api/hooks/use-academic-years';
import { useAcademicTerms as useAcademicTermsByYear } from '@/lib/api/hooks/use-academic-terms';
import { useGradeLevelList } from '@/lib/api/hooks/use-grade-levels';
import { useClassList } from '@/lib/api/hooks/use-classes';
import { useSubjectList } from '@/lib/api/hooks/use-subjects';
import { useTeacherList } from '@/lib/api/hooks/use-teachers';
import { Link } from '@/i18n/navigation';
import type {
  AttendanceOverviewContextType,
  AttendanceRiskListQueryDto,
  AttendanceRiskListSortBy,
  AttendanceRiskRow,
} from '@/types/attendance-reports';

type PaginationState = {
  page: number;
  limit: number;
  sortBy: AttendanceRiskListSortBy;
  sortOrder: 'asc' | 'desc';
};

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

function createInitialFilters(): AttendanceRiskListQueryDto {
  return {
    dateFrom: daysAgoString(29),
    dateTo: todayString(),
    threshold: 90,
    absentThreshold: 3,
    lateThreshold: 3,
    consecutiveAbsenceThreshold: 2,
  };
}

function createPagination(sortBy: AttendanceRiskListSortBy): PaginationState {
  return {
    page: 1,
    limit: 10,
    sortBy,
    sortOrder: 'desc',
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
        {description ? (
          <p className='mt-1 text-sm text-text-secondary'>{description}</p>
        ) : null}
      </div>
      {children}
    </section>
  );
}

function severityTone(severity: AttendanceRiskRow['severity']) {
  return severity === 'critical'
    ? 'bg-error-50 text-error-700 dark:bg-error-500/15 dark:text-error-300'
    : 'bg-warning-50 text-warning-700 dark:bg-warning-500/15 dark:text-warning-300';
}

function RiskTable({
  rows,
  t,
}: {
  rows: AttendanceRiskRow[];
  t: ReturnType<typeof useTranslations>;
}) {
  const columns: ColumnDef<AttendanceRiskRow>[] = [
    { id: 'studentName', header: t('risks.table.student'), accessor: (row) => row.studentName, cell: (row) => <StudentNameWithCode name={row.studentName} code={row.studentCode} />, className: 'font-medium' },
    { id: 'className', header: t('risks.table.class'), accessor: (row) => row.className || t('risks.table.notAvailable') },
    { id: 'attendanceRate', header: t('risks.table.rate'), accessor: (row) => formatPercent(row.attendanceRate) },
    { id: 'absentCount', header: t('risks.table.absent'), accessor: (row) => row.absentCount },
    { id: 'lateCount', header: t('risks.table.late'), accessor: (row) => row.lateCount },
    { id: 'consecutiveAbsenceCount', header: t('risks.table.consecutive'), accessor: (row) => row.consecutiveAbsenceCount },
    {
      id: 'severity',
      header: t('risks.table.severity'),
      accessor: (row) => row.severity,
      cell: (row) => (
        <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${severityTone(row.severity)}`}>
          {row.severity === 'critical' ? t('risks.severity.critical') : t('risks.severity.warning')}
        </span>
      ),
    },
    { id: 'reason', header: t('risks.table.reason'), accessor: (row) => row.reason },
    {
      id: 'actions',
      header: t('risks.table.actions'),
      accessor: (row) => row.studentId,
      cell: (row) => (
        <Link
          href={`/admin/reports/attendance/students/${row.studentId}`}
          className='text-primary underline-offset-4 hover:underline'
        >
          {t('risks.table.viewStudent')}
        </Link>
      ),
    },
  ];

  return (
    <DataTable
      data={rows}
      columns={columns}
      getRowId={(row) => row.studentId}
      emptyState={{ title: t('risks.states.emptyTitle'), description: t('risks.states.emptyMessage') }}
      size='sm'
    />
  );
}

function RiskSection({
  title,
  description,
  query,
  pagination,
  setPagination,
  t,
}: {
  title: string;
  description: string;
  query: {
    isLoading: boolean;
    isError: boolean;
    data?: {
      rows: AttendanceRiskRow[];
      pagination: { page: number; totalPages: number; total: number };
    };
  };
  pagination: PaginationState;
  setPagination: React.Dispatch<React.SetStateAction<PaginationState>>;
  t: ReturnType<typeof useTranslations>;
}) {
  return (
    <SectionCard title={title} description={description}>
      {query.isLoading ? (
        <p className='text-sm text-text-secondary'>{t('risks.states.loading')}</p>
      ) : query.isError || !query.data ? (
        <Alert
          variant='warning'
          title={t('risks.states.errorTitle')}
          message={t('risks.states.errorMessage')}
        />
      ) : query.data.rows.length === 0 ? (
        <Alert
          variant='info'
          title={t('risks.states.emptyTitle')}
          message={t('risks.states.emptyMessage')}
        />
      ) : (
        <>
          <RiskTable rows={query.data.rows} t={t} />
          <div className='mt-4 flex flex-wrap items-center justify-between gap-3 text-sm text-text-secondary'>
            <span>
              {t('risks.pagination', {
                page: query.data.pagination.page,
                totalPages: query.data.pagination.totalPages || 1,
                total: query.data.pagination.total,
              })}
            </span>
            <div className='flex items-center gap-2'>
              <Button
                variant='outline'
                size='sm'
                disabled={(pagination.page || 1) <= 1}
                onClick={() =>
                  setPagination((prev) => ({ ...prev, page: Math.max(1, prev.page - 1) }))
                }
              >
                {t('risks.previous')}
              </Button>
              <Button
                variant='outline'
                size='sm'
                disabled={(pagination.page || 1) >= Math.max(1, query.data.pagination.totalPages)}
                onClick={() =>
                  setPagination((prev) => ({ ...prev, page: prev.page + 1 }))
                }
              >
                {t('risks.next')}
              </Button>
            </div>
          </div>
        </>
      )}
    </SectionCard>
  );
}

export default function AttendanceRiskListsPage() {
  const t = useTranslations('attendanceReports');
  const [draftFilters, setDraftFilters] = useState<AttendanceRiskListQueryDto>(createInitialFilters);
  const [filters, setFilters] = useState<AttendanceRiskListQueryDto>(createInitialFilters);
  const [chronicPagination, setChronicPagination] = useState<PaginationState>(
    createPagination('absentCount'),
  );
  const [latePagination, setLatePagination] = useState<PaginationState>(
    createPagination('lateCount'),
  );
  const [lowAttendancePagination, setLowAttendancePagination] = useState<PaginationState>(
    { ...createPagination('attendanceRate'), sortOrder: 'asc' },
  );
  const [alertsPagination, setAlertsPagination] = useState<PaginationState>(
    createPagination('consecutiveAbsenceCount'),
  );

  const academicYearsQuery = useAcademicYearList({ page: 1, limit: 100 });
  const termsQuery = useAcademicTermsByYear(draftFilters.academicYearId || '');
  const gradeLevelsQuery = useGradeLevelList({ page: 1, limit: 100, includeDeleted: false });
  const classesQuery = useClassList({
    page: 1,
    limit: 100,
    gradeLevelId: draftFilters.gradeLevelId,
  });
  const subjectsQuery = useSubjectList({ page: 1, limit: 100, includeDeleted: false });
  const teachersQuery = useTeacherList({ page: 1, limit: 100 });

  const chronicQuery = useChronicAbsenceRisks({ ...filters, ...chronicPagination });
  const lateQuery = useRepeatedLatenessRisks({ ...filters, ...latePagination });
  const lowAttendanceQuery = useLowAttendanceRisks({ ...filters, ...lowAttendancePagination });
  const alertsQuery = useAbsenteeismAlerts({ ...filters, ...alertsPagination });

  const kpis = useMemo(
    () => [
      {
        key: 'chronic',
        label: t('risks.kpis.chronicAbsence'),
        value: chronicQuery.data?.summary.totalMatched || 0,
        tone: (chronicQuery.data?.summary.totalMatched || 0) > 0 ? ('warning' as const) : ('default' as const),
      },
      {
        key: 'late',
        label: t('risks.kpis.frequentLate'),
        value: lateQuery.data?.summary.totalMatched || 0,
        tone: (lateQuery.data?.summary.totalMatched || 0) > 0 ? ('warning' as const) : ('default' as const),
      },
      {
        key: 'low',
        label: t('risks.kpis.lowAttendance'),
        value: lowAttendanceQuery.data?.summary.totalMatched || 0,
        tone: (lowAttendanceQuery.data?.summary.totalMatched || 0) > 0 ? ('warning' as const) : ('default' as const),
      },
      {
        key: 'alerts',
        label: t('risks.kpis.absenteeismAlerts'),
        value: alertsQuery.data?.summary.totalMatched || 0,
        tone: (alertsQuery.data?.summary.totalMatched || 0) > 0 ? ('error' as const) : ('default' as const),
      },
    ],
    [alertsQuery.data?.summary.totalMatched, chronicQuery.data?.summary.totalMatched, lateQuery.data?.summary.totalMatched, lowAttendanceQuery.data?.summary.totalMatched, t],
  );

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
  const classOptions = [
    { value: '', label: t('filters.allClasses') },
    ...((classesQuery.data?.data || []).map((item) => ({ value: item.id, label: item.name })) ?? []),
  ];
  const subjectOptions = [
    { value: '', label: t('risks.filters.allSubjects') },
    ...((subjectsQuery.data?.data || []).map((item) => ({ value: item.id, label: item.name })) ?? []),
  ];
  const teacherOptions = [
    { value: '', label: t('risks.filters.allTeachers') },
    ...((teachersQuery.data?.data || []).map((item) => ({
      value: item.id,
      label: item.users?.fullName || item.users?.nameAr || item.id,
    })) ?? []),
  ];
  const contextOptions = [
    { value: '', label: t('filters.allContexts') },
    { value: 'DAILY_MOVEMENT', label: t('context.dailyMovement') },
    { value: 'CLASS_SESSION', label: t('context.classSession') },
  ];
  const sortOptions = [
    { value: 'studentName', label: t('risks.filters.sort.studentName') },
    { value: 'attendanceRate', label: t('risks.filters.sort.attendanceRate') },
    { value: 'absentCount', label: t('risks.filters.sort.absentCount') },
    { value: 'lateCount', label: t('risks.filters.sort.lateCount') },
    { value: 'consecutiveAbsenceCount', label: t('risks.filters.sort.consecutiveAbsenceCount') },
    { value: 'lastAttendanceDate', label: t('risks.filters.sort.lastAttendanceDate') },
  ];

  const resetPaging = () => {
    setChronicPagination(createPagination('absentCount'));
    setLatePagination(createPagination('lateCount'));
    setLowAttendancePagination({ ...createPagination('attendanceRate'), sortOrder: 'asc' });
    setAlertsPagination(createPagination('consecutiveAbsenceCount'));
  };

  const applyFilters = () => {
    setFilters({ ...draftFilters });
    resetPaging();
  };

  const resetFilters = () => {
    const initial = createInitialFilters();
    setDraftFilters(initial);
    setFilters(initial);
    resetPaging();
  };

  return (
    <div className='space-y-6'>
      <div className='space-y-2'>
        <h1 className='text-2xl font-bold tracking-tight text-text-primary'>{t('risks.title')}</h1>
        <p className='text-sm text-text-secondary'>{t('risks.description')}</p>
      </div>

      <SectionCard title={t('risks.filters.title')} description={t('risks.filters.description')}>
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
            onChange={(value) => setDraftFilters((prev) => ({ ...prev, academicYearId: value || undefined, termId: undefined }))}
          />
          <Select
            label={t('filters.term')}
            options={termOptions}
            value={draftFilters.termId || ''}
            onChange={(value) => setDraftFilters((prev) => ({ ...prev, termId: value || undefined }))}
            disabled={!draftFilters.academicYearId}
          />
          <Select
            label={t('filters.gradeLevel')}
            options={gradeLevelOptions}
            value={draftFilters.gradeLevelId || ''}
            onChange={(value) => setDraftFilters((prev) => ({ ...prev, gradeLevelId: value || undefined, classId: undefined }))}
          />
          <Select
            label={t('filters.class')}
            options={classOptions}
            value={draftFilters.classId || ''}
            onChange={(value) => setDraftFilters((prev) => ({ ...prev, classId: value || undefined }))}
          />
          <Select
            label={t('risks.filters.subject')}
            options={subjectOptions}
            value={draftFilters.subjectId || ''}
            onChange={(value) => setDraftFilters((prev) => ({ ...prev, subjectId: value || undefined }))}
          />
          <Select
            label={t('risks.filters.teacher')}
            options={teacherOptions}
            value={draftFilters.teacherId || ''}
            onChange={(value) => setDraftFilters((prev) => ({ ...prev, teacherId: value || undefined }))}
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
          <div className='space-y-1.5'>
            <label className='form-label'>{t('risks.filters.threshold')}</label>
            <Input type='number' min={1} max={100} value={draftFilters.threshold || 90} onChange={(event) => setDraftFilters((prev) => ({ ...prev, threshold: Number(event.target.value) || 90 }))} />
          </div>
          <div className='space-y-1.5'>
            <label className='form-label'>{t('risks.filters.absentThreshold')}</label>
            <Input type='number' min={1} max={365} value={draftFilters.absentThreshold || 3} onChange={(event) => setDraftFilters((prev) => ({ ...prev, absentThreshold: Number(event.target.value) || 3 }))} />
          </div>
          <div className='space-y-1.5'>
            <label className='form-label'>{t('risks.filters.lateThreshold')}</label>
            <Input type='number' min={1} max={365} value={draftFilters.lateThreshold || 3} onChange={(event) => setDraftFilters((prev) => ({ ...prev, lateThreshold: Number(event.target.value) || 3 }))} />
          </div>
          <div className='space-y-1.5'>
            <label className='form-label'>{t('risks.filters.consecutiveThreshold')}</label>
            <Input type='number' min={1} max={60} value={draftFilters.consecutiveAbsenceThreshold || 2} onChange={(event) => setDraftFilters((prev) => ({ ...prev, consecutiveAbsenceThreshold: Number(event.target.value) || 2 }))} />
          </div>
        </div>
        <div className='mt-4 flex flex-wrap gap-3'>
          <Button onClick={applyFilters}>{t('actions.applyFilters')}</Button>
          <Button variant='outline' onClick={resetFilters}>{t('actions.resetFilters')}</Button>
        </div>
      </SectionCard>

      <ListKpiBar items={kpis} />

      <SectionCard title={t('risks.sortControls.title')} description={t('risks.sortControls.description')}>
        <div className='grid gap-4 lg:grid-cols-4'>
          <Select
            label={t('risks.sortControls.sortBy')}
            options={sortOptions}
            value={chronicPagination.sortBy}
            onChange={(value) => {
              const sortBy = (value || 'absentCount') as AttendanceRiskListSortBy;
              setChronicPagination((prev) => ({ ...prev, page: 1, sortBy }));
              setLatePagination((prev) => ({ ...prev, page: 1, sortBy }));
              setLowAttendancePagination((prev) => ({ ...prev, page: 1, sortBy }));
              setAlertsPagination((prev) => ({ ...prev, page: 1, sortBy }));
            }}
          />
          <Select
            label={t('risks.sortControls.sortOrder')}
            options={[
              { value: 'asc', label: t('risks.sortControls.asc') },
              { value: 'desc', label: t('risks.sortControls.desc') },
            ]}
            value={chronicPagination.sortOrder}
            onChange={(value) => {
              const sortOrder = (value || 'desc') as 'asc' | 'desc';
              setChronicPagination((prev) => ({ ...prev, page: 1, sortOrder }));
              setLatePagination((prev) => ({ ...prev, page: 1, sortOrder }));
              setLowAttendancePagination((prev) => ({ ...prev, page: 1, sortOrder }));
              setAlertsPagination((prev) => ({ ...prev, page: 1, sortOrder }));
            }}
          />
        </div>
      </SectionCard>

      <div className='grid gap-6'>
        <RiskSection
          title={t('risks.sections.chronicAbsence.title')}
          description={t('risks.sections.chronicAbsence.description')}
          query={chronicQuery}
          pagination={chronicPagination}
          setPagination={setChronicPagination}
          t={t}
        />
        <RiskSection
          title={t('risks.sections.frequentLate.title')}
          description={t('risks.sections.frequentLate.description')}
          query={lateQuery}
          pagination={latePagination}
          setPagination={setLatePagination}
          t={t}
        />
        <RiskSection
          title={t('risks.sections.lowAttendance.title')}
          description={t('risks.sections.lowAttendance.description')}
          query={lowAttendanceQuery}
          pagination={lowAttendancePagination}
          setPagination={setLowAttendancePagination}
          t={t}
        />
        <RiskSection
          title={t('risks.sections.absenteeismAlerts.title')}
          description={t('risks.sections.absenteeismAlerts.description')}
          query={alertsQuery}
          pagination={alertsPagination}
          setPagination={setAlertsPagination}
          t={t}
        />
      </div>
    </div>
  );
}
