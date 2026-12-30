'use client';

import { StudentNameWithCode } from '@/components/common/StudentNameWithCode';


import { useMemo, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import Alert from '@/components/ui/alert/Alert';
import Button from '@/components/ui/button/Button';
import Select from '@/components/form/Select';
import AsyncFilterCombobox from '@/components/form/AsyncFilterCombobox';
import { searchClassOptions } from '@/lib/api/entity-lookups';
import Input from '@/components/ui/input';
import ListKpiBar from '@/components/ui/kpi/ListKpiBar';
import { DataTable } from '@/components/ui/data-table/DataTable';
import type { ColumnDef } from '@/components/ui/data-table/types';
import { Link } from '@/i18n/navigation';
import { useAllAcademicYears } from '@/lib/api/hooks/use-academic-years';
import { useAcademicTerms as useAcademicTermsByYear } from '@/lib/api/hooks/use-academic-terms';
import { useAllGradeLevels } from '@/lib/api/hooks/use-grade-levels';
import {
  useDailyMovementExceptions,
  useDailyMovementSummary,
} from '@/lib/api/hooks/use-attendance-reports';
import type {
  AttendanceLocationType,
  DailyMovementExceptionRow,
  DailyMovementExceptionSortBy,
  DailyMovementReportQueryDto,
} from '@/types/attendance-reports';

type PaginationState = {
  page: number;
  limit: number;
  sortBy: DailyMovementExceptionSortBy;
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

function createInitialFilters(): DailyMovementReportQueryDto {
  return {
    dateFrom: daysAgoString(6),
    dateTo: todayString(),
  };
}

function createPagination(): PaginationState {
  return {
    page: 1,
    limit: 10,
    sortBy: 'eventDate',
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
        {description ? <p className='mt-1 text-sm text-text-secondary'>{description}</p> : null}
      </div>
      {children}
    </section>
  );
}

function formatDateTime(value?: string | null) {
  if (!value) return '-';

  return new Intl.DateTimeFormat('en-GB', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value));
}

function severityTone(severity: DailyMovementExceptionRow['severity']) {
  return severity === 'critical'
    ? 'bg-error-50 text-error-700 dark:bg-error-500/15 dark:text-error-300'
    : 'bg-warning-50 text-warning-700 dark:bg-warning-500/15 dark:text-warning-300';
}

function statusLabel(
  status: DailyMovementExceptionRow['status'],
  t: ReturnType<typeof useTranslations>,
) {
  if (!status) {
    return t('dailyMovement.table.notAvailable');
  }

  return t(`student.status.${status.toLowerCase()}`);
}

function locationLabel(
  locationType: string | null | undefined,
  locationName: string | null | undefined,
  t: ReturnType<typeof useTranslations>,
) {
  if (!locationType && !locationName) {
    return t('dailyMovement.table.notAvailable');
  }

  if (!locationName) {
    return t(`dailyMovement.locationTypes.${locationType}`);
  }

  return locationType
    ? `${locationName} (${t(`dailyMovement.locationTypes.${locationType as AttendanceLocationType}`)})`
    : locationName;
}

function ExceptionTable({
  rows,
  t,
}: {
  rows: DailyMovementExceptionRow[];
  t: ReturnType<typeof useTranslations>;
}) {
  const columns: ColumnDef<DailyMovementExceptionRow>[] = [
    { id: 'studentName', header: t('dailyMovement.table.student'), accessor: (row) => row.studentName, cell: (row) => <StudentNameWithCode name={row.studentName} code={row.studentCode} />, className: 'font-medium' },
    {
      id: 'className',
      header: t('dailyMovement.table.class'),
      accessor: (row) => row.className || t('dailyMovement.table.notAvailable'),
    },
    { id: 'eventDate', header: t('dailyMovement.table.eventDate'), accessor: (row) => row.eventDate },
    { id: 'checkInTime', header: t('dailyMovement.table.checkIn'), accessor: (row) => formatDateTime(row.checkInTime) },
    { id: 'checkOutTime', header: t('dailyMovement.table.checkOut'), accessor: (row) => formatDateTime(row.checkOutTime) },
    {
      id: 'location',
      header: t('dailyMovement.table.location'),
      accessor: (row) => locationLabel(row.locationType, row.locationName, t),
    },
    { id: 'status', header: t('dailyMovement.table.status'), accessor: (row) => statusLabel(row.status, t) },
    {
      id: 'severity',
      header: t('dailyMovement.table.severity'),
      accessor: (row) => row.severity,
      cell: (row) => (
        <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${severityTone(row.severity)}`}>
          {row.severity === 'critical'
            ? t('dailyMovement.severity.critical')
            : t('dailyMovement.severity.warning')}
        </span>
      ),
    },
    { id: 'reason', header: t('dailyMovement.table.reason'), accessor: (row) => row.reason },
    {
      id: 'actions',
      header: t('dailyMovement.table.actions'),
      accessor: (row) => row.studentId,
      cell: (row) => (
        <Link
          href={`/admin/reports/attendance/students/${row.studentId}`}
          className='text-primary underline-offset-4 hover:underline'
        >
          {t('dailyMovement.table.viewStudent')}
        </Link>
      ),
    },
  ];

  return (
    <DataTable
      printTitle={t('dailyMovement.title')}
      data={rows}
      columns={columns}
      getRowId={(row) => `${row.sessionId}:${row.exceptionType}`}
      emptyState={{ title: t('dailyMovement.states.emptyTitle'), description: t('dailyMovement.states.emptyMessage') }}
      size='sm'
    />
  );
}

function ExceptionSection({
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
      rows: DailyMovementExceptionRow[];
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
        <p className='text-sm text-text-secondary'>{t('dailyMovement.states.loading')}</p>
      ) : query.isError || !query.data ? (
        <Alert
          variant='warning'
          title={t('dailyMovement.states.errorTitle')}
          message={t('dailyMovement.states.errorMessage')}
        />
      ) : query.data.rows.length === 0 ? (
        <Alert
          variant='info'
          title={t('dailyMovement.states.emptyTitle')}
          message={t('dailyMovement.states.emptyMessage')}
        />
      ) : (
        <>
          <ExceptionTable rows={query.data.rows} t={t} />
          <div className='mt-4 flex flex-wrap items-center justify-between gap-3 text-sm text-text-secondary'>
            <span>
              {t('dailyMovement.pagination', {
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
                {t('dailyMovement.previous')}
              </Button>
              <Button
                variant='outline'
                size='sm'
                disabled={(pagination.page || 1) >= Math.max(1, query.data.pagination.totalPages)}
                onClick={() => setPagination((prev) => ({ ...prev, page: prev.page + 1 }))}
              >
                {t('dailyMovement.next')}
              </Button>
            </div>
          </div>
        </>
      )}
    </SectionCard>
  );
}

export default function AttendanceDailyMovementReportPage() {
  const t = useTranslations('attendanceReports');
  const isAr = useLocale().startsWith('ar');
  const [draftFilters, setDraftFilters] = useState<DailyMovementReportQueryDto>(createInitialFilters);
  const [filters, setFilters] = useState<DailyMovementReportQueryDto>(createInitialFilters);
  const [latePagination, setLatePagination] = useState<PaginationState>(createPagination);
  const [missingPagination, setMissingPagination] = useState<PaginationState>(createPagination);
  const [allPagination, setAllPagination] = useState<PaginationState>(createPagination);

  const academicYearsQuery = useAllAcademicYears();
  const termsQuery = useAcademicTermsByYear(draftFilters.academicYearId || '');
  const gradeLevelsQuery = useAllGradeLevels({ includeDeleted: false });
  const summaryQuery = useDailyMovementSummary(filters);
  const lateArrivalsQuery = useDailyMovementExceptions({
    ...filters,
    exceptionType: 'LATE_ARRIVAL',
    ...latePagination,
  });
  const missingCheckoutQuery = useDailyMovementExceptions({
    ...filters,
    exceptionType: 'MISSING_CHECKOUT',
    ...missingPagination,
  });
  const allExceptionsQuery = useDailyMovementExceptions({
    ...filters,
    ...allPagination,
  });

  const summary = summaryQuery.data?.summary;

  const kpis = useMemo(() => {
    if (!summary) return [];

    return [
      {
        key: 'checkins',
        label: t('dailyMovement.kpis.checkIns'),
        value: summary.totalCheckIns,
        tone: 'info' as const,
      },
      {
        key: 'checkouts',
        label: t('dailyMovement.kpis.checkOuts'),
        value: summary.totalCheckOuts,
        tone: 'default' as const,
      },
      {
        key: 'late',
        label: t('dailyMovement.kpis.lateArrivals'),
        value: summary.lateArrivals,
        tone: summary.lateArrivals > 0 ? ('warning' as const) : ('default' as const),
      },
      {
        key: 'exceptions',
        label: t('dailyMovement.kpis.activeExceptions'),
        value: summary.activeExceptions,
        tone: summary.activeExceptions > 0 ? ('warning' as const) : ('success' as const),
      },
    ];
  }, [summary, t]);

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

  const locationOptions = [
    { value: '', label: t('dailyMovement.filters.allLocations') },
    ...(
      ['Bus', 'SchoolGate', 'Building', 'Class', 'Cafeteria', 'Library', 'Playground', 'Other'] as AttendanceLocationType[]
    ).map((value) => ({
      value,
      label: t(`dailyMovement.locationTypes.${value}`),
    })),
  ];

  const sortOptions = [
    { value: 'eventDate', label: t('dailyMovement.sort.eventDate') },
    { value: 'studentName', label: t('dailyMovement.sort.studentName') },
    { value: 'latestEventTime', label: t('dailyMovement.sort.latestEventTime') },
    { value: 'checkInTime', label: t('dailyMovement.sort.checkInTime') },
    { value: 'checkOutTime', label: t('dailyMovement.sort.checkOutTime') },
  ];

  const handleApplyFilters = () => {
    setFilters(draftFilters);
    setLatePagination(createPagination());
    setMissingPagination(createPagination());
    setAllPagination(createPagination());
  };

  const handleResetFilters = () => {
    const initial = createInitialFilters();
    setDraftFilters(initial);
    setFilters(initial);
    setLatePagination(createPagination());
    setMissingPagination(createPagination());
    setAllPagination(createPagination());
  };

  return (
    <div className='space-y-6'>
      <header className='space-y-2'>
        <h1 className='text-2xl font-semibold text-text-primary'>{t('dailyMovement.title')}</h1>
        <p className='text-sm text-text-secondary'>{t('dailyMovement.description')}</p>
      </header>

      <SectionCard title={t('dailyMovement.filters.title')} description={t('dailyMovement.filters.description')}>
        <div className='grid gap-4 md:grid-cols-2 xl:grid-cols-4'>
          <div>
            <label className='mb-1.5 block text-sm font-medium text-text-secondary'>{t('filters.dateFrom')}</label>
            <Input type='date' value={draftFilters.dateFrom} onChange={(e) => setDraftFilters((prev) => ({ ...prev, dateFrom: e.target.value }))} />
          </div>
          <div>
            <label className='mb-1.5 block text-sm font-medium text-text-secondary'>{t('filters.dateTo')}</label>
            <Input type='date' value={draftFilters.dateTo} onChange={(e) => setDraftFilters((prev) => ({ ...prev, dateTo: e.target.value }))} />
          </div>
          <div>
            <label className='mb-1.5 block text-sm font-medium text-text-secondary'>{t('filters.academicYear')}</label>
            <Select options={academicYearOptions} value={draftFilters.academicYearId || ''} onChange={(value) => setDraftFilters((prev) => ({ ...prev, academicYearId: value || undefined, termId: undefined }))} />
          </div>
          <div>
            <label className='mb-1.5 block text-sm font-medium text-text-secondary'>{t('filters.term')}</label>
            <Select options={termOptions} value={draftFilters.termId || ''} onChange={(value) => setDraftFilters((prev) => ({ ...prev, termId: value || undefined }))} />
          </div>
          <div>
            <label className='mb-1.5 block text-sm font-medium text-text-secondary'>{t('filters.gradeLevel')}</label>
            <Select options={gradeLevelOptions} value={draftFilters.gradeLevelId || ''} onChange={(value) => setDraftFilters((prev) => ({ ...prev, gradeLevelId: value || undefined, classId: undefined }))} />
          </div>
          <div>
            <label className='mb-1.5 block text-sm font-medium text-text-secondary'>{t('filters.class')}</label>
            <AsyncFilterCombobox
              value={draftFilters.classId || ''}
              placeholder={t('filters.allClasses')}
              searchPlaceholder={isAr ? 'ابحث بالاسم أو الكود...' : 'Search by name or code...'}
              minChars={1}
              loadOptions={(search) => searchClassOptions(search, isAr, { gradeLevelId: draftFilters.gradeLevelId })}
              onChange={(value) => setDraftFilters((prev) => ({ ...prev, classId: value || undefined }))}
            />
          </div>
          <div>
            <label className='mb-1.5 block text-sm font-medium text-text-secondary'>{t('dailyMovement.filters.locationType')}</label>
            <Select options={locationOptions} value={draftFilters.locationType || ''} onChange={(value) => setDraftFilters((prev) => ({ ...prev, locationType: (value as AttendanceLocationType) || undefined }))} />
          </div>
          <div>
            <label className='mb-1.5 block text-sm font-medium text-text-secondary'>{t('dailyMovement.filters.sortBy')}</label>
            <Select
              options={sortOptions}
              value={allPagination.sortBy}
              onChange={(value) => {
                const nextSortBy = value as DailyMovementExceptionSortBy;
                setLatePagination((prev) => ({ ...prev, sortBy: nextSortBy, page: 1 }));
                setMissingPagination((prev) => ({ ...prev, sortBy: nextSortBy, page: 1 }));
                setAllPagination((prev) => ({ ...prev, sortBy: nextSortBy, page: 1 }));
              }}
            />
          </div>
        </div>

        <div className='mt-4 flex flex-wrap gap-3'>
          <Button onClick={handleApplyFilters}>{t('actions.applyFilters')}</Button>
          <Button variant='outline' onClick={handleResetFilters}>
            {t('actions.resetFilters')}
          </Button>
        </div>
      </SectionCard>

      {summaryQuery.isLoading ? (
        <SectionCard title={t('dailyMovement.summary.title')} description={t('dailyMovement.summary.description')}>
          <p className='text-sm text-text-secondary'>{t('dailyMovement.states.loading')}</p>
        </SectionCard>
      ) : summaryQuery.isError || !summary ? (
        <Alert
          variant='warning'
          title={t('dailyMovement.states.errorTitle')}
          message={t('dailyMovement.states.errorMessage')}
        />
      ) : (
        <>
          <ListKpiBar items={kpis} />

          <SectionCard title={t('dailyMovement.summary.title')} description={t('dailyMovement.summary.description')}>
            <div className='grid gap-4 md:grid-cols-2 xl:grid-cols-4'>
              <div className='rounded-xl border border-border-light bg-surface-elevated p-4'>
                <p className='text-sm text-text-secondary'>{t('dailyMovement.summary.uniqueStudents')}</p>
                <p className='mt-2 text-2xl font-semibold text-text-primary'>{summary.uniqueStudents}</p>
              </div>
              <div className='rounded-xl border border-border-light bg-surface-elevated p-4'>
                <p className='text-sm text-text-secondary'>{t('dailyMovement.summary.lateArrivals')}</p>
                <p className='mt-2 text-2xl font-semibold text-text-primary'>{summary.lateArrivals}</p>
              </div>
              <div className='rounded-xl border border-border-light bg-surface-elevated p-4'>
                <p className='text-sm text-text-secondary'>{t('dailyMovement.summary.missingCheckouts')}</p>
                <p className='mt-2 text-2xl font-semibold text-text-primary'>{summary.missingCheckouts}</p>
              </div>
              <div className='rounded-xl border border-border-light bg-surface-elevated p-4'>
                <p className='text-sm text-text-secondary'>{t('dailyMovement.summary.incompleteMovements')}</p>
                <p className='mt-2 text-2xl font-semibold text-text-primary'>{summary.incompleteMovements}</p>
              </div>
            </div>
          </SectionCard>
        </>
      )}

      <ExceptionSection
        title={t('dailyMovement.sections.lateArrivals.title')}
        description={t('dailyMovement.sections.lateArrivals.description')}
        query={lateArrivalsQuery}
        pagination={latePagination}
        setPagination={setLatePagination}
        t={t}
      />

      <ExceptionSection
        title={t('dailyMovement.sections.missingCheckouts.title')}
        description={t('dailyMovement.sections.missingCheckouts.description')}
        query={missingCheckoutQuery}
        pagination={missingPagination}
        setPagination={setMissingPagination}
        t={t}
      />

      <ExceptionSection
        title={t('dailyMovement.sections.activeExceptions.title')}
        description={t('dailyMovement.sections.activeExceptions.description')}
        query={allExceptionsQuery}
        pagination={allPagination}
        setPagination={setAllPagination}
        t={t}
      />
    </div>
  );
}
