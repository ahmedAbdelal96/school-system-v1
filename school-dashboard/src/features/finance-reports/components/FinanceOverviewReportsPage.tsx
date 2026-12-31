'use client';

import { useCallback, useMemo, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { StudentNameWithCode } from '@/components/common/StudentNameWithCode';
import ListKpiBar from '@/components/ui/kpi/ListKpiBar';
import Input from '@/components/ui/input';
import Select from '@/components/form/Select';
import AsyncFilterCombobox from '@/components/form/AsyncFilterCombobox';
import { searchClassOptions } from '@/lib/api/entity-lookups';
import Button from '@/components/ui/button/Button';
import Alert from '@/components/ui/alert/Alert';
import { DataTable } from '@/components/ui/data-table/DataTable';
import type { ColumnDef } from '@/components/ui/data-table/types';
import { useAllAcademicYears } from '@/lib/api/hooks/use-academic-years';
import { useAllGradeLevels } from '@/lib/api/hooks/use-grade-levels';
import {
  useFinanceAgingBuckets,
  useFinanceAgingTrend,
  useFinanceBreakdown,
  useFinanceImpactSummary,
  useFinanceLifecycleTrend,
  useFinanceOperationsPerformance,
  useFinanceOverdueFollowUp,
  useFinanceOverdueSnapshot,
  useFinanceOverview,
  useFinanceTrend,
} from '@/lib/api/hooks/use-finance-reports';
import type {
  FinanceAgingBucket,
  FinanceOverviewQueryDto,
  FinanceSeverity,
  FinanceTrendPoint,
} from '@/types/finance-reports';
import { formatCurrencyAmount } from '@/lib/utils/currency';

function todayString() {
  return new Date().toISOString().split('T')[0];
}

function daysAgoString(days: number) {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return date.toISOString().split('T')[0];
}

function createInitialFilters(): FinanceOverviewQueryDto {
  return {
    dateFrom: daysAgoString(29),
    dateTo: todayString(),
    timeGrain: 'day',
    sortOrder: 'desc',
    page: 1,
    limit: 10,
  };
}

function formatMoney(value: number, currency: string) {
  return formatCurrencyAmount(value, currency, 'en');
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
        {description ? <p className='mt-1 text-sm text-text-secondary'>{description}</p> : null}
      </div>
      {children}
    </section>
  );
}

function TrendList({ rows, t, currency }: { rows: FinanceTrendPoint[]; t: ReturnType<typeof useTranslations>; currency: string }) {
  if (!rows.length) {
    return <p className='text-sm text-text-secondary'>{t('states.emptyTrend')}</p>;
  }

  return (
    <div className='space-y-3'>
      {rows.map((row) => (
        <div key={row.bucketKey} className='rounded-lg border border-border-light bg-surface-elevated p-3'>
          <div className='flex items-center justify-between gap-3'>
            <p className='text-sm font-medium text-text-primary'>{row.bucketKey}</p>
            <p className='text-sm text-text-secondary'>
              {t('trend.netCollections', { value: formatMoney(row.netCollections, currency) })}
            </p>
          </div>
          <div className='mt-2 grid gap-2 text-xs text-text-secondary sm:grid-cols-3'>
            <p>{t('trend.grossCollections', { value: formatMoney(row.grossCollections, currency) })}</p>
            <p>{t('trend.reversals', { value: formatMoney(row.reversals, currency) })}</p>
            <p>{t('trend.netCollections', { value: formatMoney(row.netCollections, currency) })}</p>
          </div>
        </div>
      ))}
    </div>
  );
}

const AGING_BUCKET_OPTIONS: Array<{ value: FinanceAgingBucket; labelKey: string }> = [
  { value: 'current', labelKey: 'aging.bucket.current' },
  { value: '1_30', labelKey: 'aging.bucket.days1To30' },
  { value: '31_60', labelKey: 'aging.bucket.days31To60' },
  { value: '61_90', labelKey: 'aging.bucket.days61To90' },
  { value: '90_plus', labelKey: 'aging.bucket.days90Plus' },
];

function bucketLabelKey(bucket: FinanceAgingBucket): string {
  if (bucket === '1_30') return 'aging.bucket.days1To30';
  if (bucket === '31_60') return 'aging.bucket.days31To60';
  if (bucket === '61_90') return 'aging.bucket.days61To90';
  if (bucket === '90_plus') return 'aging.bucket.days90Plus';
  return 'aging.bucket.current';
}

export default function FinanceOverviewReportsPage() {
  const isAr = useLocale() === 'ar';
  const t = useTranslations('financeReports');
  const [draftFilters, setDraftFilters] = useState<FinanceOverviewQueryDto>(createInitialFilters);
  const [filters, setFilters] = useState<FinanceOverviewQueryDto>(createInitialFilters);

  const academicYearsQuery = useAllAcademicYears();
  const gradeLevelsQuery = useAllGradeLevels();
  const overviewQuery = useFinanceOverview(filters);
  const trendQuery = useFinanceTrend(filters);
  const breakdownQuery = useFinanceBreakdown(filters);
  const overdueQuery = useFinanceOverdueSnapshot(filters);

  const agingBucketsQuery = useFinanceAgingBuckets(filters);
  const agingTrendQuery = useFinanceAgingTrend(filters);
  const followUpQuery = useFinanceOverdueFollowUp(filters);
  const lifecycleTrendQuery = useFinanceLifecycleTrend(filters);
  const impactQuery = useFinanceImpactSummary(filters);
  const operationsQuery = useFinanceOperationsPerformance(filters);

  const summary = overviewQuery.data?.summary;
  const reportCurrency = overviewQuery.data?.metadata.currency || trendQuery.data?.metadata.currency || '';
  const formatCurrency = useCallback(
    (value: number) => formatMoney(value, reportCurrency),
    [reportCurrency],
  );
  const kpis = useMemo(() => {
    if (!summary) return [];

    return [
      {
        key: 'totalInvoiced',
        label: t('kpis.totalInvoiced'),
        value: formatCurrency(summary.totalInvoiced),
      },
      {
        key: 'totalCollected',
        label: t('kpis.totalCollected'),
        value: formatCurrency(summary.totalCollectedNet),
        tone: summary.totalCollectedNet > 0 ? ('success' as const) : undefined,
      },
      {
        key: 'outstandingBalance',
        label: t('kpis.outstandingBalance'),
        value: formatCurrency(summary.outstandingBalance),
        tone: summary.outstandingBalance > 0 ? ('warning' as const) : ('success' as const),
      },
      {
        key: 'collectionRate',
        label: t('kpis.collectionRate'),
        value: formatPercent(summary.collectionRate),
        tone: summary.collectionRate >= 70 ? ('success' as const) : ('warning' as const),
      },
      {
        key: 'overdueRate',
        label: t('kpis.overdueRate'),
        value: formatPercent(summary.overdueRate),
        tone: summary.overdueRate <= 20 ? ('success' as const) : ('warning' as const),
      },
      ...(summary.overdueTotal != null
        ? [
            {
              key: 'overdueTotal',
              label: summary.overdueLabelAr || t('kpis.overdueTotal'),
              value: formatCurrency(summary.overdueTotal),
              tone: summary.overdueTotal > 0 ? ('warning' as const) : ('success' as const),
            },
          ]
        : []),
      ...(summary.dueTodayTotal != null
        ? [
            {
              key: 'dueTodayTotal',
              label: summary.dueTodayLabelAr || t('kpis.dueTodayTotal'),
              value: formatCurrency(summary.dueTodayTotal),
            },
          ]
        : []),
      ...(summary.studentCreditTotal != null
        ? [
            {
              key: 'studentCreditTotal',
              label: summary.studentCreditLabelAr || t('kpis.studentCreditTotal'),
              value: formatCurrency(summary.studentCreditTotal),
            },
          ]
        : []),
    ];
  }, [summary, t, formatCurrency]);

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

  const pagination = overdueQuery.data?.pagination;
  const hasError = Boolean(
    overviewQuery.error ||
      trendQuery.error ||
      breakdownQuery.error ||
      overdueQuery.error ||
      agingBucketsQuery.error ||
      agingTrendQuery.error ||
      followUpQuery.error ||
      lifecycleTrendQuery.error ||
      impactQuery.error ||
      operationsQuery.error,
  );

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

          <Select
            label={t('filters.academicYear')}
            options={[
              { value: '', label: t('filters.allAcademicYears') },
              ...((academicYearsQuery.data?.data || []).map((row) => ({
                value: row.id,
                label: row.name,
              })) ?? []),
            ]}
            value={draftFilters.academicYearId || ''}
            onChange={(value) =>
              setDraftFilters((prev) => ({ ...prev, academicYearId: value || undefined }))
            }
          />

          <Select
            label={t('filters.gradeLevel')}
            options={[
              { value: '', label: t('filters.allGradeLevels') },
              ...((gradeLevelsQuery.data?.data || []).map((row) => ({
                value: row.id,
                label: row.name,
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

          <AsyncFilterCombobox
            label={t('filters.class')}
            value={draftFilters.classId || ''}
            placeholder={t('filters.allClasses')}
            searchPlaceholder={isAr ? 'ابحث بالاسم أو الكود...' : 'Search by name or code...'}
            minChars={1}
            loadOptions={(search) => searchClassOptions(search, isAr, { gradeLevelId: draftFilters.gradeLevelId })}
            onChange={(value) => setDraftFilters((prev) => ({ ...prev, classId: value || undefined }))}
          />

          <div className='space-y-1.5'>
            <label className='form-label'>{t('filters.feeType')}</label>
            <Input
              value={draftFilters.feeType || ''}
              placeholder={t('filters.feeTypePlaceholder')}
              onChange={(event) =>
                setDraftFilters((prev) => ({ ...prev, feeType: event.target.value || undefined }))
              }
            />
          </div>

          <Select
            label={t('filters.severity')}
            options={[
              { value: '', label: t('filters.allSeverities') },
              { value: 'low', label: t('severity.low') },
              { value: 'medium', label: t('severity.medium') },
              { value: 'high', label: t('severity.high') },
              { value: 'critical', label: t('severity.critical') },
            ]}
            value={draftFilters.severity || ''}
            onChange={(value) =>
              setDraftFilters((prev) => ({ ...prev, severity: (value || undefined) as FinanceSeverity }))
            }
          />

          <Select
            label={t('filters.ageBucket')}
            options={[
              { value: '', label: t('filters.allAgeBuckets') },
              ...AGING_BUCKET_OPTIONS.map((bucket) => ({ value: bucket.value, label: t(bucket.labelKey) })),
            ]}
            value={draftFilters.ageBucket || ''}
            onChange={(value) =>
              setDraftFilters((prev) => ({ ...prev, ageBucket: (value || undefined) as FinanceAgingBucket }))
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
                timeGrain: (value as FinanceOverviewQueryDto['timeGrain']) || 'day',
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
                sortOrder: (value as FinanceOverviewQueryDto['sortOrder']) || 'desc',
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

      {hasError ? (
        <Alert variant='error' title={t('states.errorTitle')} message={t('states.errorMessage')} />
      ) : null}

      <ListKpiBar items={kpis} loading={overviewQuery.isLoading} />

      <div className='grid gap-6 xl:grid-cols-2'>
        <SectionCard title={t('trend.title')} description={t('trend.description')}>
          {trendQuery.isLoading ? (
            <p className='text-sm text-text-secondary'>{t('states.loadingTrend')}</p>
          ) : (
            <TrendList rows={trendQuery.data?.trend || []} t={t} currency={reportCurrency} />
          )}
        </SectionCard>

        <SectionCard title={t('breakdown.title')} description={t('breakdown.description')}>
          {breakdownQuery.isLoading ? (
            <p className='text-sm text-text-secondary'>{t('states.loadingBreakdown')}</p>
          ) : breakdownQuery.data?.paymentMethodBreakdown?.length ? (
            <div className='space-y-2'>
              {breakdownQuery.data.paymentMethodBreakdown.map((row) => (
                <div
                  key={row.method}
                  className='flex items-center justify-between rounded-lg border border-border-light bg-surface-elevated p-3 text-sm'
                >
                  <div>
                    <p className='font-medium text-text-primary'>{row.method}</p>
                    <p className='text-xs text-text-secondary'>
                      {t('breakdown.count', { count: row.count })}
                    </p>
                  </div>
                  <div className='text-end'>
                    <p className='font-medium text-text-primary'>
                      {t('breakdown.netAmount', { value: formatCurrency(row.netAmount) })}
                    </p>
                    <p className='text-xs text-text-secondary'>
                      {t('breakdown.grossAmount', { value: formatCurrency(row.grossAmount) })}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className='text-sm text-text-secondary'>{t('states.emptyBreakdown')}</p>
          )}
        </SectionCard>
      </div>

      <div className='grid gap-6 xl:grid-cols-2'>
        <SectionCard title={t('aging.title')} description={t('aging.description')}>
          {agingBucketsQuery.isLoading ? (
            <p className='text-sm text-text-secondary'>{t('states.loadingAging')}</p>
          ) : agingBucketsQuery.data?.buckets.length ? (
            <div className='space-y-2'>
              {AGING_BUCKET_OPTIONS.map((bucket) => {
                const row = agingBucketsQuery.data?.buckets.find((b) => b.bucket === bucket.value);
                return (
                  <div key={bucket.value} className='flex items-center justify-between rounded-lg border border-border-light bg-surface-elevated p-3 text-sm'>
                    <p className='font-medium text-text-primary'>{t(bucket.labelKey)}</p>
                    <div className='text-end text-text-secondary'>
                      <p>{t('aging.invoiceCount', { count: row?.invoiceCount || 0 })}</p>
                      <p>{t('aging.balanceAmount', { value: formatCurrency(row?.balanceAmount || 0) })}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className='text-sm text-text-secondary'>{t('states.emptyAging')}</p>
          )}
        </SectionCard>

        <SectionCard title={t('agingTrend.title')} description={t('agingTrend.description')}>
          {agingTrendQuery.isLoading ? (
            <p className='text-sm text-text-secondary'>{t('states.loadingAgingTrend')}</p>
          ) : agingTrendQuery.data?.trend.length ? (
            <div className='space-y-2'>
              {agingTrendQuery.data.trend.slice(0, 8).map((row) => (
                <div key={row.bucketKey} className='rounded-lg border border-border-light bg-surface-elevated p-3 text-xs text-text-secondary'>
                  <p className='text-sm font-medium text-text-primary'>{row.bucketKey}</p>
                  <p>{t('agingTrend.current', { value: formatCurrency(row.current) })}</p>
                  <p>{t('agingTrend.days1To30', { value: formatCurrency(row.days1To30) })}</p>
                  <p>{t('agingTrend.days31To60', { value: formatCurrency(row.days31To60) })}</p>
                  <p>{t('agingTrend.days61To90', { value: formatCurrency(row.days61To90) })}</p>
                  <p>{t('agingTrend.days90Plus', { value: formatCurrency(row.days90Plus) })}</p>
                </div>
              ))}
            </div>
          ) : (
            <p className='text-sm text-text-secondary'>{t('states.emptyAgingTrend')}</p>
          )}
        </SectionCard>
      </div>

      <div className='grid gap-6 xl:grid-cols-2'>
        <SectionCard title={t('lifecycle.title')} description={t('lifecycle.description')}>
          {lifecycleTrendQuery.isLoading ? (
            <p className='text-sm text-text-secondary'>{t('states.loadingLifecycle')}</p>
          ) : lifecycleTrendQuery.data?.trend.length ? (
            <div className='space-y-2'>
              {lifecycleTrendQuery.data.trend.slice(0, 8).map((row) => (
                <div key={row.bucketKey} className='rounded-lg border border-border-light bg-surface-elevated p-3 text-xs text-text-secondary'>
                  <p className='text-sm font-medium text-text-primary'>{row.bucketKey}</p>
                  <p>{t('lifecycle.open', { count: row.open })}</p>
                  <p>{t('lifecycle.partial', { count: row.partial })}</p>
                  <p>{t('lifecycle.paid', { count: row.paid })}</p>
                  <p>{t('lifecycle.overdue', { count: row.overdue })}</p>
                </div>
              ))}
            </div>
          ) : (
            <p className='text-sm text-text-secondary'>{t('states.emptyLifecycle')}</p>
          )}
        </SectionCard>

        <SectionCard title={t('impact.title')} description={t('impact.description')}>
          {impactQuery.isLoading ? (
            <p className='text-sm text-text-secondary'>{t('states.loadingImpact')}</p>
          ) : impactQuery.data?.impact ? (
            <div className='grid gap-3 md:grid-cols-2'>
              <div className='rounded-lg border border-border-light bg-surface-elevated p-3 text-sm'>
                <p className='text-text-secondary'>{t('impact.totalReversals')}</p>
                <p className='mt-1 font-semibold text-text-primary'>{formatCurrency(impactQuery.data.impact.totalReversals)}</p>
              </div>
              <div className='rounded-lg border border-border-light bg-surface-elevated p-3 text-sm'>
                <p className='text-text-secondary'>{t('impact.totalCreditAdjustments')}</p>
                <p className='mt-1 font-semibold text-text-primary'>{formatCurrency(impactQuery.data.impact.totalCreditAdjustments)}</p>
              </div>
              <div className='rounded-lg border border-border-light bg-surface-elevated p-3 text-sm'>
                <p className='text-text-secondary'>{t('impact.totalDebitAdjustments')}</p>
                <p className='mt-1 font-semibold text-text-primary'>{formatCurrency(impactQuery.data.impact.totalDebitAdjustments)}</p>
              </div>
              <div className='rounded-lg border border-border-light bg-surface-elevated p-3 text-sm'>
                <p className='text-text-secondary'>{t('impact.totalWaivers')}</p>
                <p className='mt-1 font-semibold text-text-primary'>{formatCurrency(impactQuery.data.impact.totalWaivers)}</p>
              </div>
              <div className='rounded-lg border border-border-light bg-surface-elevated p-3 text-sm md:col-span-2'>
                <p className='text-text-secondary'>{t('impact.netImpact')}</p>
                <p className='mt-1 text-lg font-semibold text-text-primary'>{formatCurrency(impactQuery.data.impact.netImpact)}</p>
              </div>
            </div>
          ) : (
            <p className='text-sm text-text-secondary'>{t('states.emptyImpact')}</p>
          )}
        </SectionCard>
      </div>

      <SectionCard title={t('followUp.title')} description={t('followUp.description')}>
        {followUpQuery.isLoading ? (
          <p className='text-sm text-text-secondary'>{t('states.loadingFollowUp')}</p>
        ) : followUpQuery.data?.rows.length ? (
          <DataTable
            printTitle={t('followUp.title')}
            data={followUpQuery.data.rows}
            columns={[
              { id: 'invoiceNumber', header: t('followUp.invoiceNumber'), accessor: (row) => row.invoiceNumber },
              { id: 'studentName', header: t('followUp.student'), accessor: (row) => isAr ? row.studentNameAr || row.studentName : row.studentName, cell: (row) => <StudentNameWithCode name={isAr ? row.studentNameAr || row.studentName : row.studentName} code={row.studentCode} /> },
              { id: 'ageBucket', header: t('followUp.ageBucket'), accessor: (row) => t(bucketLabelKey(row.ageBucket)) },
              { id: 'severity', header: t('followUp.severity'), accessor: (row) => t(`severity.${row.severity}`) },
              { id: 'daysOverdue', header: t('followUp.daysOverdue'), accessor: (row) => row.daysOverdue },
              { id: 'overdueAmount', header: t('followUp.overdueAmount'), accessor: (row) => formatCurrency(row.overdueAmount ?? row.balanceAmount) },
              { id: 'balanceAmount', header: t('followUp.balance'), accessor: (row) => formatCurrency(row.balanceAmount) },
            ] as ColumnDef<(typeof followUpQuery.data.rows)[number]>[]}
            getRowId={(row) => row.invoiceId}
            emptyState={{ title: t('states.emptyFollowUp') }}
            size='sm'
          />
        ) : (
          <p className='text-sm text-text-secondary'>{t('states.emptyFollowUp')}</p>
        )}
      </SectionCard>

      <SectionCard title={t('operations.title')} description={t('operations.description')}>
        {operationsQuery.isLoading ? (
          <p className='text-sm text-text-secondary'>{t('states.loadingOperations')}</p>
        ) : operationsQuery.data ? (
          <div className='space-y-4'>
            <div className='grid gap-3 md:grid-cols-3'>
              <div className='rounded-lg border border-border-light bg-surface-elevated p-3 text-sm'>
                <p className='text-text-secondary'>{t('operations.closedDays')}</p>
                <p className='mt-1 font-semibold text-text-primary'>{operationsQuery.data.operationsSummary.closedDays}</p>
              </div>
              <div className='rounded-lg border border-border-light bg-surface-elevated p-3 text-sm'>
                <p className='text-text-secondary'>{t('operations.totalPaymentsCount')}</p>
                <p className='mt-1 font-semibold text-text-primary'>{operationsQuery.data.operationsSummary.totalPaymentsCount}</p>
              </div>
              <div className='rounded-lg border border-border-light bg-surface-elevated p-3 text-sm'>
                <p className='text-text-secondary'>{t('operations.totalNetMovement')}</p>
                <p className='mt-1 font-semibold text-text-primary'>{formatCurrency(operationsQuery.data.operationsSummary.totalNetMovement)}</p>
              </div>
            </div>

            <div className='grid gap-4 xl:grid-cols-3'>
              <div className='rounded-lg border border-border-light bg-surface-elevated p-3'>
                <h3 className='mb-2 text-sm font-semibold text-text-primary'>{t('operations.dayCloseRows')}</h3>
                <div className='space-y-2 text-xs text-text-secondary'>
                  {operationsQuery.data.dayCloseRows.slice(0, 8).map((row) => (
                    <div key={`${row.closeDate}-${row.cashierUserId || 'na'}`} className='rounded border border-border-light bg-surface-primary p-2'>
                      <p className='font-medium text-text-primary'>{row.closeDate}</p>
                      <p>{row.cashierName || '-'}</p>
                      <p>{t('operations.netMovementLabel', { value: formatCurrency(row.netMovement) })}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className='rounded-lg border border-border-light bg-surface-elevated p-3'>
                <h3 className='mb-2 text-sm font-semibold text-text-primary'>{t('operations.methodPerformance')}</h3>
                <div className='space-y-2 text-xs text-text-secondary'>
                  {operationsQuery.data.methodPerformance.map((row) => (
                    <div key={row.method} className='rounded border border-border-light bg-surface-primary p-2'>
                      <p className='font-medium text-text-primary'>{row.method}</p>
                      <p>{t('operations.countLabel', { count: row.count })}</p>
                      <p>{t('operations.netMovementLabel', { value: formatCurrency(row.netAmount) })}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className='rounded-lg border border-border-light bg-surface-elevated p-3'>
                <h3 className='mb-2 text-sm font-semibold text-text-primary'>{t('operations.cashierPerformance')}</h3>
                <div className='space-y-2 text-xs text-text-secondary'>
                  {operationsQuery.data.cashierPerformance.slice(0, 8).map((row) => (
                    <div key={row.cashierUserId} className='rounded border border-border-light bg-surface-primary p-2'>
                      <p className='font-medium text-text-primary'>{row.cashierName}</p>
                      <p>{t('operations.countLabel', { count: row.count })}</p>
                      <p>{t('operations.netMovementLabel', { value: formatCurrency(row.netAmount) })}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        ) : (
          <p className='text-sm text-text-secondary'>{t('states.emptyOperations')}</p>
        )}
      </SectionCard>

      <SectionCard title={t('overdue.title')} description={t('overdue.description')}>
        {overdueQuery.isLoading ? (
          <p className='text-sm text-text-secondary'>{t('states.loadingOverdue')}</p>
        ) : overdueQuery.data?.rows.length ? (
          <>
            <DataTable
              printTitle={t('overdue.title')}
              data={overdueQuery.data.rows}
              columns={[
                { id: 'invoiceNumber', header: t('overdue.invoiceNumber'), accessor: (row) => row.invoiceNumber },
                { id: 'studentName', header: t('overdue.student'), accessor: (row) => isAr ? row.studentNameAr || row.studentName : row.studentName, cell: (row) => <StudentNameWithCode name={isAr ? row.studentNameAr || row.studentName : row.studentName} code={row.studentCode} /> },
                { id: 'dueDate', header: t('overdue.dueDate'), accessor: (row) => row.dueDate },
                { id: 'daysOverdue', header: t('overdue.daysOverdue'), accessor: (row) => row.daysOverdue },
                { id: 'overdueAmount', header: t('overdue.overdueAmount'), accessor: (row) => formatCurrency(row.overdueAmount ?? row.balanceAmount) },
                { id: 'balanceAmount', header: t('overdue.balance'), accessor: (row) => formatCurrency(row.balanceAmount) },
              ] as ColumnDef<(typeof overdueQuery.data.rows)[number]>[]}
              getRowId={(row) => row.invoiceId}
              emptyState={{ title: t('states.emptyOverdue') }}
              size='sm'
            />

            <div className='mt-4 flex items-center justify-between gap-3'>
              <p className='text-sm text-text-secondary'>
                {t('overdue.pagination', {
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
          <p className='text-sm text-text-secondary'>{t('states.emptyOverdue')}</p>
        )}
      </SectionCard>
    </div>
  );
}
