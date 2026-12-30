'use client';

import { useMemo, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import ListKpiBar from '@/components/ui/kpi/ListKpiBar';
import Input from '@/components/ui/input';
import Select from '@/components/form/Select';
import AsyncFilterCombobox from '@/components/form/AsyncFilterCombobox';
import { searchBusOptions, searchRouteOptions } from '@/lib/api/entity-lookups';
import Button from '@/components/ui/button/Button';
import Alert from '@/components/ui/alert/Alert';
import { DataTable } from '@/components/ui/data-table/DataTable';
import type { ColumnDef } from '@/components/ui/data-table/types';
import {
  useTransportActionQueue,
  useTransportCapacityStress,
  useTransportMissingAssignments,
  useTransportOperationalDetail,
  useTransportOverview,
  useTransportOverviewBreakdown,
  useTransportOverviewDetails,
  useTransportPunctualityIncidents,
  useTransportRouteReliability,
  useTransportOverviewTrend,
} from '@/lib/api/hooks/use-transport-reports';
import type {
  TransportOperationalIssueRow,
  TransportOverviewQueryDto,
} from '@/types/transport-reports';

function todayString() {
  return new Date().toISOString().split('T')[0];
}

function daysAgoString(days: number) {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return date.toISOString().split('T')[0];
}

function createInitialFilters(): TransportOverviewQueryDto {
  return {
    dateFrom: daysAgoString(29),
    dateTo: todayString(),
    timeGrain: 'day',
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

function issueTone(value: 'warning' | 'critical') {
  if (value === 'critical') {
    return 'bg-error-50 text-error-700 dark:bg-error-500/15 dark:text-error-300';
  }
  return 'bg-warning-50 text-warning-700 dark:bg-warning-500/15 dark:text-warning-300';
}

function readinessTone(value: 'ready' | 'warning' | 'critical') {
  if (value === 'critical') return 'text-error-600';
  if (value === 'warning') return 'text-warning-600';
  return 'text-success-600';
}

function IssuesTable({
  rows,
  t,
}: {
  rows: TransportOperationalIssueRow[];
  t: ReturnType<typeof useTranslations>;
}) {
  const columns: ColumnDef<TransportOperationalIssueRow>[] = [
    { id: 'issueType', header: t('table.issueType'), accessor: (row) => t(`issueTypes.${row.issueType}`) },
    {
      id: 'severity',
      header: t('table.severity'),
      accessor: (row) => row.severity,
      cell: (row) => (
        <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${issueTone(row.severity)}`}>
          {t(`severity.${row.severity}`)}
        </span>
      ),
    },
    { id: 'entityName', header: t('table.entity'), accessor: (row) => row.entityName },
    { id: 'metricValue', header: t('table.metric'), accessor: (row) => row.metricValue },
    { id: 'message', header: t('table.message'), accessor: (row) => row.message },
  ];

  return (
    <DataTable
      printTitle={t('title')}
      data={rows}
      columns={columns}
      getRowId={(row) => `${row.issueType}-${row.entityId}`}
      emptyState={{ title: t('states.emptyDetails') }}
      size='sm'
    />
  );
}

export default function TransportOverviewReportsPage() {
  const t = useTranslations('transportReports');
  const isAr = useLocale().startsWith('ar');
  const [draftFilters, setDraftFilters] = useState<TransportOverviewQueryDto>(createInitialFilters);
  const [filters, setFilters] = useState<TransportOverviewQueryDto>(createInitialFilters);
  const [selectedRouteId, setSelectedRouteId] = useState<string | undefined>(undefined);

  const overviewQuery = useTransportOverview(filters);
  const trendQuery = useTransportOverviewTrend(filters);
  const breakdownQuery = useTransportOverviewBreakdown(filters);
  const detailsQuery = useTransportOverviewDetails(filters);
  const actionQueueQuery = useTransportActionQueue(filters);
  const routeReliabilityQuery = useTransportRouteReliability(filters);
  const capacityStressQuery = useTransportCapacityStress(filters);
  const missingAssignmentsQuery = useTransportMissingAssignments(filters);
  const punctualityIncidentsQuery = useTransportPunctualityIncidents(filters);
  const operationalDetailQuery = useTransportOperationalDetail(selectedRouteId, filters);

  const summary = overviewQuery.data?.summary;

  const kpis = useMemo(() => {
    if (!summary) return [];
    return [
      { key: 'totalRoutes', label: t('kpis.totalRoutes'), value: summary.totalRoutes },
      {
        key: 'assignmentCoverageRate',
        label: t('kpis.assignmentCoverageRate'),
        value: formatPercent(summary.assignmentCoverageRate),
        tone: summary.assignmentCoverageRate >= 80 ? ('success' as const) : ('warning' as const),
      },
      {
        key: 'capacityUtilizationRate',
        label: t('kpis.capacityUtilizationRate'),
        value: formatPercent(summary.capacityUtilizationRate),
        tone: summary.capacityUtilizationRate <= 100 ? ('success' as const) : ('warning' as const),
      },
      {
        key: 'punctualityRate',
        label: t('kpis.punctualityRate'),
        value: formatPercent(summary.punctualityRate),
        tone: summary.punctualityRate >= 80 ? ('success' as const) : ('warning' as const),
      },
    ];
  }, [summary, t]);

  const applyFilters = () => {
    setSelectedRouteId(undefined);
    setFilters({ ...draftFilters, page: 1 });
  };

  const resetFilters = () => {
    const initial = createInitialFilters();
    setDraftFilters(initial);
    setSelectedRouteId(undefined);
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
            <Input type='date' value={draftFilters.dateFrom} onChange={(e) => setDraftFilters((p) => ({ ...p, dateFrom: e.target.value }))} />
          </div>
          <div className='space-y-1.5'>
            <label className='form-label'>{t('filters.dateTo')}</label>
            <Input type='date' value={draftFilters.dateTo} onChange={(e) => setDraftFilters((p) => ({ ...p, dateTo: e.target.value }))} />
          </div>

          <AsyncFilterCombobox
            label={t('filters.route')}
            value={draftFilters.routeId || ''}
            placeholder={t('filters.allRoutes')}
            searchPlaceholder={isAr ? 'ابحث بالاسم أو الكود...' : 'Search by name or code...'}
            minChars={1}
            loadOptions={(search) => searchRouteOptions(search, isAr)}
            onChange={(value) => setDraftFilters((prev) => ({ ...prev, routeId: value || undefined }))}
          />

          <AsyncFilterCombobox
            label={t('filters.bus')}
            value={draftFilters.busId || ''}
            placeholder={t('filters.allBuses')}
            searchPlaceholder={isAr ? 'ابحث بالاسم أو الكود...' : 'Search by name or code...'}
            minChars={1}
            loadOptions={(search) => searchBusOptions(search, isAr)}
            onChange={(value) => setDraftFilters((prev) => ({ ...prev, busId: value || undefined }))}
          />

          <Select
            label={t('filters.status')}
            options={[
              { value: '', label: t('filters.allStatuses') },
              { value: 'Active', label: t('status.active') },
              { value: 'Inactive', label: t('status.inactive') },
              { value: 'Maintenance', label: t('status.maintenance') },
            ]}
            value={draftFilters.status || ''}
            onChange={(value) => setDraftFilters((prev) => ({ ...prev, status: value || undefined }))}
          />

          <Select
            label={t('filters.timeGrain')}
            options={[
              { value: 'day', label: t('timeGrain.day') },
              { value: 'week', label: t('timeGrain.week') },
              { value: 'month', label: t('timeGrain.month') },
            ]}
            value={draftFilters.timeGrain || 'day'}
            onChange={(value) => setDraftFilters((prev) => ({ ...prev, timeGrain: value as TransportOverviewQueryDto['timeGrain'] }))}
          />

          <Select
            label={t('filters.sortBy')}
            options={[
              { value: 'severity', label: t('sort.severity') },
              { value: 'issueType', label: t('sort.issueType') },
              { value: 'entityName', label: t('sort.entityName') },
              { value: 'metricValue', label: t('sort.metricValue') },
            ]}
            value={draftFilters.sortBy || 'severity'}
            onChange={(value) => setDraftFilters((prev) => ({ ...prev, sortBy: value as TransportOverviewQueryDto['sortBy'] }))}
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
        detailsQuery.error ||
        actionQueueQuery.error ||
        routeReliabilityQuery.error ||
        capacityStressQuery.error ||
        missingAssignmentsQuery.error ||
        punctualityIncidentsQuery.error ||
        operationalDetailQuery.error) ? (
        <Alert variant='error' title={t('states.errorTitle')} message={t('states.errorMessage')} />
      ) : null}

      <ListKpiBar items={kpis} loading={overviewQuery.isLoading} />

      {summary ? (
        <SectionCard title={t('summary.title')} description={t('summary.description')}>
          <div className='grid gap-4 md:grid-cols-2 xl:grid-cols-4'>
            <div className='rounded-xl border border-border-light bg-surface-elevated p-4'>
              <p className='text-sm text-text-secondary'>{t('summary.routesWithoutBus')}</p>
              <p className='mt-2 text-2xl font-semibold text-error-600'>{summary.routesWithoutBus}</p>
            </div>
            <div className='rounded-xl border border-border-light bg-surface-elevated p-4'>
              <p className='text-sm text-text-secondary'>{t('summary.studentsWithoutTransport')}</p>
              <p className='mt-2 text-2xl font-semibold text-warning-600'>{summary.studentsWithoutTransport}</p>
            </div>
            <div className='rounded-xl border border-border-light bg-surface-elevated p-4'>
              <p className='text-sm text-text-secondary'>{t('summary.lateCheckIns')}</p>
              <p className='mt-2 text-2xl font-semibold text-warning-600'>{summary.lateCheckIns}</p>
            </div>
            <div className='rounded-xl border border-border-light bg-surface-elevated p-4'>
              <p className='text-sm text-text-secondary'>{t('summary.unresolvedOperationalIssues')}</p>
              <p className='mt-2 text-2xl font-semibold text-error-600'>{summary.unresolvedOperationalIssues}</p>
            </div>
          </div>

          {overviewQuery.data?.alerts?.length ? (
            <div className='mt-4 space-y-3'>
              {overviewQuery.data.alerts.map((alert) => (
                <Alert key={alert.code} variant={alert.level === 'critical' ? 'error' : alert.level === 'warning' ? 'warning' : 'info'} title={alert.code} message={alert.message} />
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
                  <div className='mt-2 grid gap-2 text-xs text-text-secondary sm:grid-cols-4'>
                    <p>{t('trend.checkIns', { count: point.checkIns })}</p>
                    <p>{t('trend.onTimeCheckIns', { count: point.onTimeCheckIns })}</p>
                    <p>{t('trend.lateCheckIns', { count: point.lateCheckIns })}</p>
                    <p>{t('trend.punctualityRate', { value: formatPercent(point.punctualityRate) })}</p>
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
                <h3 className='mb-3 text-sm font-semibold text-text-primary'>{t('breakdown.byRoute')}</h3>
                {(breakdownQuery.data?.breakdown.byRoute || []).slice(0, 6).map((row) => (
                  <div key={row.routeId} className='mb-2 flex items-center justify-between text-sm'>
                    <span className='text-text-primary'>{row.routeName}</span>
                    <span className={readinessTone(row.operationalStatus)}>{formatPercent(row.utilizationRate)}</span>
                  </div>
                ))}
                {!(breakdownQuery.data?.breakdown.byRoute || []).length ? (
                  <p className='text-sm text-text-secondary'>{t('states.noBreakdownData')}</p>
                ) : null}
              </div>

              <div className='rounded-xl border border-border-light bg-surface-elevated p-4'>
                <h3 className='mb-3 text-sm font-semibold text-text-primary'>{t('breakdown.byBus')}</h3>
                {(breakdownQuery.data?.breakdown.byBus || []).slice(0, 6).map((row) => (
                  <div key={row.busId} className='mb-2 flex items-center justify-between text-sm'>
                    <span className='text-text-primary'>{row.busNumber}</span>
                    <span className={readinessTone(row.operationalStatus)}>{formatPercent(row.punctualityRate)}</span>
                  </div>
                ))}
                {!(breakdownQuery.data?.breakdown.byBus || []).length ? (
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
            <IssuesTable rows={detailsQuery.data.rows} t={t} />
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
          <p className='text-sm text-text-secondary'>{t('states.emptyDetails')}</p>
        )}
      </SectionCard>

      <div className='grid gap-6 xl:grid-cols-2'>
        <SectionCard title={t('phase2.actionQueue.title')} description={t('phase2.actionQueue.description')}>
          {actionQueueQuery.isLoading ? (
            <p className='text-sm text-text-secondary'>{t('phase2.states.loadingActionQueue')}</p>
          ) : actionQueueQuery.data?.rows.length ? (
            <div className='space-y-2'>
              {actionQueueQuery.data.rows.slice(0, 8).map((row) => (
                <div key={`${row.issueType}-${row.entityId}`} className='rounded-lg border border-border-light bg-surface-elevated p-3 text-sm'>
                  <div className='flex items-center justify-between gap-3'>
                    <p className='font-medium text-text-primary'>{t(`issueTypes.${row.issueType}`)}</p>
                    <span className={`rounded-full px-2 py-0.5 text-xs ${issueTone(row.severity)}`}>
                      {t(`severity.${row.severity}`)}
                    </span>
                  </div>
                  <p className='mt-1 text-xs text-text-secondary'>{row.message}</p>
                </div>
              ))}
            </div>
          ) : (
            <p className='text-sm text-text-secondary'>{t('phase2.states.emptyActionQueue')}</p>
          )}
        </SectionCard>

        <SectionCard title={t('phase2.reliability.title')} description={t('phase2.reliability.description')}>
          {routeReliabilityQuery.isLoading ? (
            <p className='text-sm text-text-secondary'>{t('phase2.states.loadingReliability')}</p>
          ) : routeReliabilityQuery.data?.rows.length ? (
            <div className='space-y-2'>
              {routeReliabilityQuery.data.rows.slice(0, 10).map((row) => (
                <button
                  key={row.routeId}
                  type='button'
                  onClick={() => setSelectedRouteId(row.routeId)}
                  className='w-full rounded-lg border border-border-light bg-surface-elevated p-3 text-start text-sm transition hover:bg-surface-tertiary'
                >
                  <div className='flex items-center justify-between gap-3'>
                    <p className='font-medium text-text-primary'>{row.routeName}</p>
                    <p className={row.reliabilityStatus === 'critical' ? 'text-error-600' : row.reliabilityStatus === 'watch' ? 'text-warning-600' : 'text-success-600'}>
                      {row.punctualityRate.toFixed(1)}%
                    </p>
                  </div>
                  <p className='mt-1 text-xs text-text-secondary'>
                    {t('phase2.reliability.checkIns', { count: row.totalCheckIns })} · {t('phase2.reliability.lateRate', { value: formatPercent(row.lateRate) })}
                  </p>
                </button>
              ))}
            </div>
          ) : (
            <p className='text-sm text-text-secondary'>{t('phase2.states.emptyReliability')}</p>
          )}
        </SectionCard>
      </div>

      <div className='grid gap-6 xl:grid-cols-2'>
        <SectionCard title={t('phase2.capacity.title')} description={t('phase2.capacity.description')}>
          {capacityStressQuery.isLoading ? (
            <p className='text-sm text-text-secondary'>{t('phase2.states.loadingCapacity')}</p>
          ) : capacityStressQuery.data?.rows.length ? (
            <div className='space-y-2'>
              {capacityStressQuery.data.rows.slice(0, 8).map((row) => (
                <div key={row.routeId} className='rounded-lg border border-border-light bg-surface-elevated p-3 text-sm'>
                  <div className='flex items-center justify-between gap-3'>
                    <p className='font-medium text-text-primary'>{row.routeName}</p>
                    <p className={row.stressLevel === 'over_capacity' ? 'text-error-600' : 'text-warning-600'}>
                      {formatPercent(row.utilizationRate)}
                    </p>
                  </div>
                  <p className='mt-1 text-xs text-text-secondary'>
                    {row.assignedStudents}/{row.capacity} · {row.busNumber || '-'}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <p className='text-sm text-text-secondary'>{t('phase2.states.emptyCapacity')}</p>
          )}
        </SectionCard>

        <SectionCard title={t('phase2.missing.title')} description={t('phase2.missing.description')}>
          {missingAssignmentsQuery.isLoading ? (
            <p className='text-sm text-text-secondary'>{t('phase2.states.loadingMissing')}</p>
          ) : missingAssignmentsQuery.data?.rows.length ? (
            <div className='space-y-2'>
              {missingAssignmentsQuery.data.rows.slice(0, 8).map((row, idx) => (
                <div key={`${row.issueType}-${row.entityId}-${idx}`} className='rounded-lg border border-border-light bg-surface-elevated p-3 text-sm'>
                  <div className='flex items-center justify-between gap-3'>
                    <p className='font-medium text-text-primary'>{t(`issueTypes.${row.issueType}`)}</p>
                    <p className='text-text-secondary'>{row.affectedCount}</p>
                  </div>
                  <p className='mt-1 text-xs text-text-secondary'>{row.message}</p>
                </div>
              ))}
            </div>
          ) : (
            <p className='text-sm text-text-secondary'>{t('phase2.states.emptyMissing')}</p>
          )}
        </SectionCard>
      </div>

      <div className='grid gap-6 xl:grid-cols-2'>
        <SectionCard title={t('phase2.incidents.title')} description={t('phase2.incidents.description')}>
          {punctualityIncidentsQuery.isLoading ? (
            <p className='text-sm text-text-secondary'>{t('phase2.states.loadingIncidents')}</p>
          ) : punctualityIncidentsQuery.data?.rows.length ? (
            <div className='space-y-2'>
              {punctualityIncidentsQuery.data.rows.slice(0, 8).map((row) => (
                <div key={row.routeId} className='rounded-lg border border-border-light bg-surface-elevated p-3 text-sm'>
                  <div className='flex items-center justify-between gap-3'>
                    <p className='font-medium text-text-primary'>{row.routeName}</p>
                    <span className={`rounded-full px-2 py-0.5 text-xs ${issueTone(row.severity)}`}>{t(`severity.${row.severity}`)}</span>
                  </div>
                  <p className='mt-1 text-xs text-text-secondary'>
                    {t('phase2.incidents.lateRate', { value: formatPercent(row.lateRate) })} · {t('phase2.incidents.checkIns', { count: row.checkIns })}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <p className='text-sm text-text-secondary'>{t('phase2.states.emptyIncidents')}</p>
          )}
        </SectionCard>

        <SectionCard title={t('phase2.detail.title')} description={t('phase2.detail.description')}>
          {!selectedRouteId ? (
            <p className='text-sm text-text-secondary'>{t('phase2.detail.selectRoute')}</p>
          ) : operationalDetailQuery.isLoading ? (
            <p className='text-sm text-text-secondary'>{t('phase2.states.loadingDetail')}</p>
          ) : operationalDetailQuery.data ? (
            <div className='space-y-3 text-sm'>
              <div className='rounded-lg border border-border-light bg-surface-elevated p-3'>
                <p className='font-medium text-text-primary'>{operationalDetailQuery.data.detail.route.routeName}</p>
                <p className='mt-1 text-xs text-text-secondary'>
                  {t('phase2.detail.utilization', { value: formatPercent(operationalDetailQuery.data.detail.route.utilizationRate) })} · {t('phase2.detail.punctuality', { value: formatPercent(operationalDetailQuery.data.detail.route.punctualityRate) })}
                </p>
              </div>
              {(operationalDetailQuery.data.detail.issues || []).slice(0, 6).map((issue, idx) => (
                <div key={`${issue.issueType}-${idx}`} className='rounded-lg border border-border-light bg-surface-elevated p-3 text-xs'>
                  <p className='font-medium text-text-primary'>{t(`issueTypes.${issue.issueType}`)}</p>
                  <p className='mt-1 text-text-secondary'>{issue.message}</p>
                </div>
              ))}
              {!operationalDetailQuery.data.detail.issues.length ? (
                <p className='text-sm text-text-secondary'>{t('phase2.states.emptyDetail')}</p>
              ) : null}
            </div>
          ) : (
            <p className='text-sm text-text-secondary'>{t('phase2.states.emptyDetail')}</p>
          )}
        </SectionCard>
      </div>
    </div>
  );
}


