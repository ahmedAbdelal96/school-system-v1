'use client';

import { useMemo, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { StudentNameWithCode } from '@/components/common/StudentNameWithCode';
import ListKpiBar from '@/components/ui/kpi/ListKpiBar';
import Input from '@/components/ui/input';
import Select from '@/components/form/Select';
import AsyncFilterCombobox from '@/components/form/AsyncFilterCombobox';
import { searchBookOptions, searchClassOptions } from '@/lib/api/entity-lookups';
import Button from '@/components/ui/button/Button';
import Alert from '@/components/ui/alert/Alert';
import { DataTable } from '@/components/ui/data-table/DataTable';
import type { ColumnDef } from '@/components/ui/data-table/types';
import {
  useLibraryOverview,
  useLibraryOverviewBreakdown,
  useLibraryOverviewDetails,
  useLibraryOverviewTrend,
} from '@/lib/api/hooks/use-library-reports';
import type { LibraryOverviewDetailRow, QueryLibraryOverviewDto } from '@/types/library-reports';

function todayString() {
  return new Date().toISOString().split('T')[0];
}

function daysAgoString(days: number) {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return date.toISOString().split('T')[0];
}

function createInitialFilters(): QueryLibraryOverviewDto {
  return {
    dateFrom: daysAgoString(29),
    dateTo: todayString(),
    timeGrain: 'day',
    sortBy: 'daysOverdue',
    sortOrder: 'desc',
    page: 1,
    limit: 10,
  };
}

function formatPercent(value: number) {
  return `${value.toFixed(1)}%`;
}

function statusTone(value: 'borrowed' | 'returned' | 'overdue') {
  if (value === 'overdue') {
    return 'bg-error-50 text-error-700 dark:bg-error-500/15 dark:text-error-300';
  }

  if (value === 'borrowed') {
    return 'bg-warning-50 text-warning-700 dark:bg-warning-500/15 dark:text-warning-300';
  }

  return 'bg-success-50 text-success-700 dark:bg-success-500/15 dark:text-success-300';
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

function DetailsTable({
  rows,
  t,
}: {
  rows: LibraryOverviewDetailRow[];
  t: ReturnType<typeof useTranslations>;
}) {
  const isAr = useLocale() === 'ar';
  const columns: ColumnDef<LibraryOverviewDetailRow>[] = [
    { id: 'bookTitle', header: t('table.book'), accessor: (row) => row.bookTitle },
    { id: 'studentName', header: t('table.student'), accessor: (row) => isAr ? row.studentNameAr || row.studentName : row.studentName, cell: (row) => <StudentNameWithCode name={isAr ? row.studentNameAr || row.studentName : row.studentName} code={row.studentCode} /> },
    { id: 'className', header: t('table.class'), accessor: (row) => row.className || '-' },
    { id: 'borrowerType', header: t('table.borrowerType'), accessor: (row) => row.borrowerType || '-' },
    {
      id: 'status',
      header: t('table.status'),
      accessor: (row) => row.status,
      cell: (row) => (
        <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${statusTone(row.status)}`}>
          {t(`statuses.${row.status}`)}
        </span>
      ),
    },
    { id: 'borrowDate', header: t('table.borrowDate'), accessor: (row) => row.borrowDate },
    { id: 'expectedReturnDate', header: t('table.expectedReturnDate'), accessor: (row) => row.expectedReturnDate || '-' },
    { id: 'daysOverdue', header: t('table.daysOverdue'), accessor: (row) => row.daysOverdue },
  ];

  return (
    <DataTable
      printTitle={t('title')}
      data={rows}
      columns={columns}
      getRowId={(row) => row.borrowRecordId}
      emptyState={{ title: t('states.emptyDetails') }}
      size='sm'
    />
  );
}

export default function LibraryOverviewReportsPage() {
  const t = useTranslations('libraryReports');
  const isAr = useLocale() === 'ar';
  const [draftFilters, setDraftFilters] = useState<QueryLibraryOverviewDto>(createInitialFilters);
  const [filters, setFilters] = useState<QueryLibraryOverviewDto>(createInitialFilters);

  const overviewQuery = useLibraryOverview(filters);
  const trendQuery = useLibraryOverviewTrend(filters);
  const breakdownQuery = useLibraryOverviewBreakdown(filters);
  const detailsQuery = useLibraryOverviewDetails(filters);

  const summary = overviewQuery.data?.summary;

  const kpis = useMemo(() => {
    if (!summary) return [];

    return [
      { key: 'totalBooks', label: t('kpis.totalBooks'), value: summary.totalBooks },
      {
        key: 'circulationRate',
        label: t('kpis.circulationRate'),
        value: formatPercent(summary.circulationRate),
        tone: summary.circulationRate <= 85 ? ('success' as const) : ('warning' as const),
      },
      {
        key: 'activeBorrowerCoverageRate',
        label: t('kpis.activeBorrowerCoverageRate'),
        value: formatPercent(summary.activeBorrowerCoverageRate),
        tone:
          summary.activeBorrowerCoverageRate >= 20 ? ('success' as const) : ('warning' as const),
      },
      {
        key: 'overdueRate',
        label: t('kpis.overdueRate'),
        value: formatPercent(summary.overdueRate),
        tone: summary.overdueRate <= 20 ? ('success' as const) : ('warning' as const),
      },
    ];
  }, [summary, t]);

  const applyFilters = () => setFilters({ ...draftFilters, page: 1 });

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
        <h1 className='text-2xl font-bold tracking-tight text-text-primary'>{t('title')}</h1>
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

          <AsyncFilterCombobox
            label={t('filters.book')}
            value={draftFilters.bookId || ''}
            placeholder={t('filters.allBooks')}
            searchPlaceholder={isAr ? 'ابحث بالاسم أو الكود...' : 'Search by name or code...'}
            minChars={1}
            loadOptions={(search) => searchBookOptions(search, isAr)}
            onChange={(value) => setDraftFilters((prev) => ({ ...prev, bookId: value || undefined }))}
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

          <Select
            label={t('filters.status')}
            options={[
              { value: '', label: t('filters.allStatuses') },
              { value: 'borrowed', label: t('statuses.borrowed') },
              { value: 'overdue', label: t('statuses.overdue') },
              { value: 'returned', label: t('statuses.returned') },
            ]}
            value={draftFilters.status || ''}
            onChange={(value) =>
              setDraftFilters((prev) => ({
                ...prev,
                status: (value || undefined) as QueryLibraryOverviewDto['status'],
              }))
            }
          />

          <Select
            label={t('filters.timeGrain')}
            options={[
              { value: 'day', label: t('timeGrain.day') },
              { value: 'week', label: t('timeGrain.week') },
              { value: 'month', label: t('timeGrain.month') },
            ]}
            value={draftFilters.timeGrain || 'day'}
            onChange={(value) =>
              setDraftFilters((prev) => ({
                ...prev,
                timeGrain: value as QueryLibraryOverviewDto['timeGrain'],
              }))
            }
          />

          <Select
            label={t('filters.sortBy')}
            options={[
              { value: 'daysOverdue', label: t('sort.daysOverdue') },
              { value: 'borrowDate', label: t('sort.borrowDate') },
              { value: 'expectedReturnDate', label: t('sort.expectedReturnDate') },
              { value: 'status', label: t('sort.status') },
            ]}
            value={draftFilters.sortBy || 'daysOverdue'}
            onChange={(value) =>
              setDraftFilters((prev) => ({
                ...prev,
                sortBy: value as QueryLibraryOverviewDto['sortBy'],
              }))
            }
          />

          <Select
            label={t('filters.sortOrder')}
            options={[
              { value: 'desc', label: t('sort.desc') },
              { value: 'asc', label: t('sort.asc') },
            ]}
            value={draftFilters.sortOrder || 'desc'}
            onChange={(value) =>
              setDraftFilters((prev) => ({
                ...prev,
                sortOrder: value as QueryLibraryOverviewDto['sortOrder'],
              }))
            }
          />
        </div>

        <div className='mt-4 flex flex-wrap gap-3'>
          <Button onClick={applyFilters}>{t('actions.applyFilters')}</Button>
          <Button variant='outline' onClick={resetFilters}>{t('actions.resetFilters')}</Button>
        </div>
      </SectionCard>

      {overviewQuery.error || trendQuery.error || breakdownQuery.error || detailsQuery.error ? (
        <Alert variant='error' title={t('states.errorTitle')} message={t('states.errorMessage')} />
      ) : null}

      <ListKpiBar items={kpis} loading={overviewQuery.isLoading} />

      {summary ? (
        <SectionCard title={t('summary.title')} description={t('summary.description')}>
          <div className='grid gap-4 md:grid-cols-2 xl:grid-cols-4'>
            <div className='rounded-xl border border-border-light bg-surface-elevated p-4'>
              <p className='text-sm text-text-secondary'>{t('summary.activeBorrowings')}</p>
              <p className='mt-2 text-2xl font-semibold text-warning-600'>
                {summary.activeBorrowings}
              </p>
            </div>
            <div className='rounded-xl border border-border-light bg-surface-elevated p-4'>
              <p className='text-sm text-text-secondary'>{t('summary.returnedBorrowings')}</p>
              <p className='mt-2 text-2xl font-semibold text-success-600'>
                {summary.returnedBorrowings}
              </p>
            </div>
            <div className='rounded-xl border border-border-light bg-surface-elevated p-4'>
              <p className='text-sm text-text-secondary'>{t('summary.overdueBorrowings')}</p>
              <p className='mt-2 text-2xl font-semibold text-error-600'>
                {summary.overdueBorrowings}
              </p>
            </div>
            <div className='rounded-xl border border-border-light bg-surface-elevated p-4'>
              <p className='text-sm text-text-secondary'>{t('summary.activeBorrowers')}</p>
              <p className='mt-2 text-2xl font-semibold text-info-500'>{summary.activeBorrowers}</p>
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
                    <p>{t('trend.borrowed', { count: point.borrowed })}</p>
                    <p>{t('trend.returned', { count: point.returned })}</p>
                    <p>{t('trend.overdue', { count: point.overdue })}</p>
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
            <div className='grid gap-4 md:grid-cols-3'>
              <div className='rounded-xl border border-border-light bg-surface-elevated p-4'>
                <h3 className='mb-3 text-sm font-semibold text-text-primary'>{t('breakdown.byCategory')}</h3>
                {(breakdownQuery.data?.breakdown.byCategory || []).slice(0, 5).map((row) => (
                  <div key={row.status} className='mb-2 flex items-center justify-between text-sm'>
                    <span className='text-text-primary'>{t(`statuses.${row.status}`)}</span>
                    <span className='text-text-secondary'>{row.count}</span>
                  </div>
                ))}
                {!(breakdownQuery.data?.breakdown.byCategory || []).length ? (
                  <p className='text-sm text-text-secondary'>{t('states.noBreakdownData')}</p>
                ) : null}
              </div>

              <div className='rounded-xl border border-border-light bg-surface-elevated p-4'>
                <h3 className='mb-3 text-sm font-semibold text-text-primary'>{t('breakdown.byClass')}</h3>
                {(breakdownQuery.data?.breakdown.byClass || []).slice(0, 5).map((row) => (
                  <div key={row.classId} className='mb-2 flex items-center justify-between text-sm'>
                    <span className='text-text-primary'>{row.className}</span>
                    <span className='text-text-secondary'>{row.borrowCount}</span>
                  </div>
                ))}
                {!(breakdownQuery.data?.breakdown.byClass || []).length ? (
                  <p className='text-sm text-text-secondary'>{t('states.noBreakdownData')}</p>
                ) : null}
              </div>

              <div className='rounded-xl border border-border-light bg-surface-elevated p-4'>
                <h3 className='mb-3 text-sm font-semibold text-text-primary'>{t('breakdown.byBorrowerType')}</h3>
                {(breakdownQuery.data?.breakdown.byBorrowerType || []).slice(0, 5).map((row) => (
                  <div
                    key={row.borrowerType}
                    className='mb-2 flex items-center justify-between gap-3 text-sm'
                  >
                    <span className='truncate text-text-primary'>{row.borrowerType}</span>
                    <span className='text-text-secondary'>{row.borrowCount}</span>
                  </div>
                ))}
                {!(breakdownQuery.data?.breakdown.byBorrowerType || []).length ? (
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
            <DetailsTable rows={detailsQuery.data.rows} t={t} />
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
