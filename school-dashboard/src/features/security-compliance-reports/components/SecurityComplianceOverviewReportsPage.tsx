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
  useSecurityComplianceActionQueue,
  useSecurityComplianceActorDetail,
  useSecurityComplianceActorInvestigations,
  useSecurityComplianceIpDetail,
  useSecurityComplianceIpInvestigations,
  useSecurityComplianceOverview,
  useSecurityComplianceOverviewBreakdown,
  useSecurityComplianceOverviewDetails,
  useSecurityComplianceOverviewTrend,
  useSecurityCompliancePolicyRecurrence,
  useSecurityComplianceSuspiciousActorsFollowUp,
  useSecurityComplianceSuspiciousIpsFollowUp,
} from '@/lib/api/hooks/use-security-compliance-reports';
import type {
  SecurityComplianceActorDrilldownRow,
  SecurityComplianceDetailRow,
  SecurityComplianceIpDrilldownRow,
  SecurityComplianceOverviewQueryDto,
} from '@/types/security-compliance-reports';

function todayString() {
  return new Date().toISOString().split('T')[0];
}

function daysAgoString(days: number) {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return date.toISOString().split('T')[0];
}

function createInitialFilters(): SecurityComplianceOverviewQueryDto {
  return {
    dateFrom: daysAgoString(29),
    dateTo: todayString(),
    timeGrain: 'day',
    sortBy: 'createdAt',
    sortOrder: 'desc',
    page: 1,
    limit: 10,
  };
}

function levelTone(value: 'info' | 'warning' | 'critical') {
  if (value === 'critical') return 'bg-error-50 text-error-700 dark:bg-error-500/15 dark:text-error-300';
  if (value === 'warning') return 'bg-warning-50 text-warning-700 dark:bg-warning-500/15 dark:text-warning-300';
  return 'bg-info-50 text-info-700 dark:bg-info-500/15 dark:text-info-300';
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

function DetailsTable({ rows, t }: { rows: SecurityComplianceDetailRow[]; t: ReturnType<typeof useTranslations> }) {
  const columns: ColumnDef<SecurityComplianceDetailRow>[] = [
    { id: 'itemType', header: t('table.itemType'), accessor: (row) => t(`itemTypes.${row.itemType}`) },
    {
      id: 'level',
      header: t('table.level'),
      accessor: (row) => row.level,
      cell: (row) => (
        <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${levelTone(row.level)}`}>
          {t(`levels.${row.level}`)}
        </span>
      ),
    },
    { id: 'title', header: t('table.titleColumn'), accessor: (row) => row.title },
    { id: 'actor', header: t('table.actor'), accessor: (row) => row.actor || '-' },
    { id: 'category', header: t('table.category'), accessor: (row) => row.category || '-' },
    { id: 'sourceIp', header: t('table.sourceIp'), accessor: (row) => row.sourceIp || '-' },
    { id: 'reason', header: t('table.reason'), accessor: (row) => row.reason },
  ];

  return (
    <DataTable
      printTitle={t('title')}
      data={rows}
      columns={columns}
      getRowId={(row) => `${row.itemType}-${row.id}`}
      emptyState={{ title: t('states.emptyDetails') }}
      size='sm'
    />
  );
}

function ActorRowsTable({
  rows,
  t,
  onSelect,
}: {
  rows: SecurityComplianceActorDrilldownRow[];
  t: ReturnType<typeof useTranslations>;
  onSelect: (actor: string) => void;
}) {
  const columns: ColumnDef<SecurityComplianceActorDrilldownRow>[] = [
    { id: 'actor', header: t('phase2.actor'), accessor: (row) => row.actor },
    { id: 'failedLogins', header: t('phase2.failedLogins'), accessor: (row) => row.failedLogins },
    { id: 'lockedEvents', header: t('phase2.lockedEvents'), accessor: (row) => row.lockedEvents },
    { id: 'auditEvents', header: t('phase2.auditEvents'), accessor: (row) => row.auditEvents },
    {
      id: 'highestLevel',
      header: t('phase2.highestLevel'),
      accessor: (row) => row.highestLevel,
      cell: (row) => (
        <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${levelTone(row.highestLevel)}`}>
          {t(`levels.${row.highestLevel}`)}
        </span>
      ),
    },
  ];

  return (
    <DataTable
      printTitle={t('title')}
      data={rows}
      columns={columns}
      getRowId={(row) => row.actor}
      emptyState={{ title: t('phase2.emptyActorInvestigations') }}
      onRowClick={(row) => onSelect(row.actor)}
      size='sm'
    />
  );
}

function IpRowsTable({
  rows,
  t,
  onSelect,
}: {
  rows: SecurityComplianceIpDrilldownRow[];
  t: ReturnType<typeof useTranslations>;
  onSelect: (ip: string) => void;
}) {
  const columns: ColumnDef<SecurityComplianceIpDrilldownRow>[] = [
    { id: 'sourceIp', header: t('phase2.sourceIp'), accessor: (row) => row.sourceIp },
    { id: 'failedLogins', header: t('phase2.failedLogins'), accessor: (row) => row.failedLogins },
    { id: 'suspiciousEvents', header: t('phase2.suspiciousEvents'), accessor: (row) => row.suspiciousEvents },
    { id: 'auditEvents', header: t('phase2.auditEvents'), accessor: (row) => row.auditEvents },
    {
      id: 'highestLevel',
      header: t('phase2.highestLevel'),
      accessor: (row) => row.highestLevel,
      cell: (row) => (
        <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${levelTone(row.highestLevel)}`}>
          {t(`levels.${row.highestLevel}`)}
        </span>
      ),
    },
  ];

  return (
    <DataTable
      printTitle={t('title')}
      data={rows}
      columns={columns}
      getRowId={(row) => row.sourceIp}
      emptyState={{ title: t('phase2.emptyIpInvestigations') }}
      onRowClick={(row) => onSelect(row.sourceIp)}
      size='sm'
    />
  );
}

export default function SecurityComplianceOverviewReportsPage() {
  const t = useTranslations('securityComplianceReports');
  const [draftFilters, setDraftFilters] = useState<SecurityComplianceOverviewQueryDto>(createInitialFilters);
  const [filters, setFilters] = useState<SecurityComplianceOverviewQueryDto>(createInitialFilters);
  const [selectedActor, setSelectedActor] = useState<string>();
  const [selectedIp, setSelectedIp] = useState<string>();

  const overviewQuery = useSecurityComplianceOverview(filters);
  const trendQuery = useSecurityComplianceOverviewTrend(filters);
  const breakdownQuery = useSecurityComplianceOverviewBreakdown(filters);
  const detailsQuery = useSecurityComplianceOverviewDetails(filters);
  const actionQueueQuery = useSecurityComplianceActionQueue(filters);
  const actorInvestigationsQuery = useSecurityComplianceActorInvestigations(filters);
  const ipInvestigationsQuery = useSecurityComplianceIpInvestigations(filters);
  const policyRecurrenceQuery = useSecurityCompliancePolicyRecurrence(filters);
  const suspiciousActorsQuery = useSecurityComplianceSuspiciousActorsFollowUp(filters);
  const suspiciousIpsQuery = useSecurityComplianceSuspiciousIpsFollowUp(filters);
  const actorDetailQuery = useSecurityComplianceActorDetail(selectedActor, filters);
  const ipDetailQuery = useSecurityComplianceIpDetail(selectedIp, filters);

  const summary = overviewQuery.data?.summary;

  const kpis = useMemo(() => {
    if (!summary) return [];

    return [
      { key: 'failedLoginCount', label: t('kpis.failedLoginCount'), value: summary.failedLoginCount },
      { key: 'lockedUsersCount', label: t('kpis.lockedUsersCount'), value: summary.lockedUsersCount },
      { key: 'suspiciousIpCount', label: t('kpis.suspiciousIpCount'), value: summary.suspiciousIpCount },
      { key: 'criticalAuditCount', label: t('kpis.criticalAuditCount'), value: summary.criticalAuditCount },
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
            label={t('filters.timeGrain')}
            options={[
              { value: 'day', label: t('timeGrain.day') },
              { value: 'week', label: t('timeGrain.week') },
              { value: 'month', label: t('timeGrain.month') },
            ]}
            value={draftFilters.timeGrain || 'day'}
            onChange={(value) => setDraftFilters((prev) => ({ ...prev, timeGrain: value as SecurityComplianceOverviewQueryDto['timeGrain'] }))}
          />

          <Select
            label={t('filters.sortBy')}
            options={[
              { value: 'createdAt', label: t('sort.createdAt') },
              { value: 'severity', label: t('sort.severity') },
              { value: 'category', label: t('sort.category') },
              { value: 'itemType', label: t('sort.itemType') },
            ]}
            value={draftFilters.sortBy || 'createdAt'}
            onChange={(value) => setDraftFilters((prev) => ({ ...prev, sortBy: value as SecurityComplianceOverviewQueryDto['sortBy'] }))}
          />

          <Select
            label={t('filters.sortOrder')}
            options={[
              { value: 'desc', label: t('sort.desc') },
              { value: 'asc', label: t('sort.asc') },
            ]}
            value={draftFilters.sortOrder || 'desc'}
            onChange={(value) => setDraftFilters((prev) => ({ ...prev, sortOrder: value as SecurityComplianceOverviewQueryDto['sortOrder'] }))}
          />
        </div>

        <div className='mt-4 flex flex-wrap gap-3'>
          <Button onClick={applyFilters}>{t('actions.applyFilters')}</Button>
          <Button variant='outline' onClick={resetFilters}>{t('actions.resetFilters')}</Button>
        </div>
      </SectionCard>

      {(overviewQuery.error || trendQuery.error || breakdownQuery.error || detailsQuery.error) ? (
        <Alert variant='error' title={t('states.errorTitle')} message={t('states.errorMessage')} />
      ) : null}

      <ListKpiBar items={kpis} loading={overviewQuery.isLoading} />

      {summary ? (
        <SectionCard title={t('summary.title')} description={t('summary.description')}>
          <div className='grid gap-4 md:grid-cols-2 xl:grid-cols-4'>
            <div className='rounded-xl border border-border-light bg-surface-elevated p-4'>
              <p className='text-sm text-text-secondary'>{t('summary.failedLoginUniqueUsers')}</p>
              <p className='mt-2 text-2xl font-semibold text-warning-600'>{summary.failedLoginUniqueUsers}</p>
            </div>
            <div className='rounded-xl border border-border-light bg-surface-elevated p-4'>
              <p className='text-sm text-text-secondary'>{t('summary.failedLoginUniqueIps')}</p>
              <p className='mt-2 text-2xl font-semibold text-warning-600'>{summary.failedLoginUniqueIps}</p>
            </div>
            <div className='rounded-xl border border-border-light bg-surface-elevated p-4'>
              <p className='text-sm text-text-secondary'>{t('summary.auditActivityCount')}</p>
              <p className='mt-2 text-2xl font-semibold text-info-500'>{summary.auditActivityCount}</p>
            </div>
            <div className='rounded-xl border border-border-light bg-surface-elevated p-4'>
              <p className='text-sm text-text-secondary'>{t('summary.criticalAuditCount')}</p>
              <p className='mt-2 text-2xl font-semibold text-error-600'>{summary.criticalAuditCount}</p>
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
          ) : (trendQuery.data?.trend || []).length ? (
            <div className='space-y-3'>
              {(trendQuery.data?.trend || []).map((point) => (
                <div key={point.bucketKey} className='rounded-xl border border-border-light p-3'>
                  <p className='text-sm font-medium text-text-primary'>{point.label}</p>
                  <div className='mt-2 grid gap-2 text-xs text-text-secondary sm:grid-cols-2'>
                    <p>{t('trend.failedLogins', { count: point.failedLogins })}</p>
                    <p>{t('trend.lockedUsers', { count: point.lockedUsers })}</p>
                    <p>{t('trend.suspiciousEvents', { count: point.suspiciousEvents })}</p>
                    <p>{t('trend.auditActivities', { count: point.auditActivities })}</p>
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
                <h3 className='mb-3 text-sm font-semibold text-text-primary'>{t('breakdown.byAction')}</h3>
                {(breakdownQuery.data?.breakdown.byAction || []).slice(0, 6).map((row) => (
                  <div key={row.action} className='mb-2 flex items-center justify-between text-sm'>
                    <span className='truncate text-text-primary'>{row.action}</span>
                    <span className='text-text-secondary'>{row.count}</span>
                  </div>
                ))}
              </div>

              <div className='rounded-xl border border-border-light bg-surface-elevated p-4'>
                <h3 className='mb-3 text-sm font-semibold text-text-primary'>{t('breakdown.byEntity')}</h3>
                {(breakdownQuery.data?.breakdown.byEntity || []).slice(0, 6).map((row) => (
                  <div key={row.entity} className='mb-2 flex items-center justify-between text-sm'>
                    <span className='truncate text-text-primary'>{row.entity}</span>
                    <span className='text-text-secondary'>{row.count}</span>
                  </div>
                ))}
              </div>

              <div className='rounded-xl border border-border-light bg-surface-elevated p-4'>
                <h3 className='mb-3 text-sm font-semibold text-text-primary'>{t('breakdown.bySeverity')}</h3>
                {(breakdownQuery.data?.breakdown.bySeverity || []).slice(0, 6).map((row) => (
                  <div key={row.severity} className='mb-2 flex items-center justify-between text-sm'>
                    <span className='truncate text-text-primary'>{row.severity}</span>
                    <span className='text-text-secondary'>{row.count}</span>
                  </div>
                ))}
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

      <SectionCard title={t('phase2.actionQueueTitle')} description={t('phase2.actionQueueDescription')}>
        {actionQueueQuery.isLoading ? (
          <p className='text-sm text-text-secondary'>{t('phase2.loadingActionQueue')}</p>
        ) : actionQueueQuery.data?.rows.length ? (
          <div className='space-y-3'>
            {actionQueueQuery.data.rows.slice(0, 8).map((row) => (
              <div key={`${row.itemType}-${row.id}`} className='rounded-xl border border-border-light p-3'>
                <div className='flex items-center justify-between gap-3'>
                  <p className='text-sm font-medium text-text-primary'>{row.title}</p>
                  <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${levelTone(row.level)}`}>
                    {t(`levels.${row.level}`)}
                  </span>
                </div>
                <p className='mt-1 text-xs text-text-secondary'>{row.reason}</p>
              </div>
            ))}
          </div>
        ) : (
          <p className='text-sm text-text-secondary'>{t('phase2.emptyActionQueue')}</p>
        )}
      </SectionCard>

      <div className='grid gap-6 xl:grid-cols-2'>
        <SectionCard title={t('phase2.actorInvestigationTitle')} description={t('phase2.actorInvestigationDescription')}>
          {actorInvestigationsQuery.isLoading ? (
            <p className='text-sm text-text-secondary'>{t('phase2.loadingActorInvestigations')}</p>
          ) : actorInvestigationsQuery.data?.rows.length ? (
            <ActorRowsTable rows={actorInvestigationsQuery.data.rows} t={t} onSelect={setSelectedActor} />
          ) : (
            <p className='text-sm text-text-secondary'>{t('phase2.emptyActorInvestigations')}</p>
          )}
        </SectionCard>

        <SectionCard title={t('phase2.ipInvestigationTitle')} description={t('phase2.ipInvestigationDescription')}>
          {ipInvestigationsQuery.isLoading ? (
            <p className='text-sm text-text-secondary'>{t('phase2.loadingIpInvestigations')}</p>
          ) : ipInvestigationsQuery.data?.rows.length ? (
            <IpRowsTable rows={ipInvestigationsQuery.data.rows} t={t} onSelect={setSelectedIp} />
          ) : (
            <p className='text-sm text-text-secondary'>{t('phase2.emptyIpInvestigations')}</p>
          )}
        </SectionCard>
      </div>

      <div className='grid gap-6 xl:grid-cols-3'>
        <SectionCard title={t('phase2.policyRecurrenceTitle')}>
          {policyRecurrenceQuery.isLoading ? (
            <p className='text-sm text-text-secondary'>{t('phase2.loadingPolicyRecurrence')}</p>
          ) : (
            <div className='space-y-2'>
              {(policyRecurrenceQuery.data?.rows || []).slice(0, 8).map((row) => (
                <div key={`${row.recurrenceType}-${row.key}`} className='flex items-center justify-between rounded-lg border border-border-light p-2 text-sm'>
                  <span className='truncate text-text-primary'>{row.key}</span>
                  <span className='text-text-secondary'>{row.occurrences}</span>
                </div>
              ))}
              {!policyRecurrenceQuery.data?.rows.length ? (
                <p className='text-sm text-text-secondary'>{t('phase2.emptyPolicyRecurrence')}</p>
              ) : null}
            </div>
          )}
        </SectionCard>

        <SectionCard title={t('phase2.suspiciousActorsTitle')}>
          {suspiciousActorsQuery.isLoading ? (
            <p className='text-sm text-text-secondary'>{t('phase2.loadingSuspiciousActors')}</p>
          ) : (
            <div className='space-y-2'>
              {(suspiciousActorsQuery.data?.rows || []).slice(0, 8).map((row) => (
                <div key={row.key} className='flex items-center justify-between rounded-lg border border-border-light p-2 text-sm'>
                  <span className='truncate text-text-primary'>{row.key}</span>
                  <span className='text-text-secondary'>{row.failedLogins}</span>
                </div>
              ))}
              {!suspiciousActorsQuery.data?.rows.length ? (
                <p className='text-sm text-text-secondary'>{t('phase2.emptySuspiciousActors')}</p>
              ) : null}
            </div>
          )}
        </SectionCard>

        <SectionCard title={t('phase2.suspiciousIpsTitle')}>
          {suspiciousIpsQuery.isLoading ? (
            <p className='text-sm text-text-secondary'>{t('phase2.loadingSuspiciousIps')}</p>
          ) : (
            <div className='space-y-2'>
              {(suspiciousIpsQuery.data?.rows || []).slice(0, 8).map((row) => (
                <div key={row.key} className='flex items-center justify-between rounded-lg border border-border-light p-2 text-sm'>
                  <span className='truncate text-text-primary'>{row.key}</span>
                  <span className='text-text-secondary'>{row.failedLogins}</span>
                </div>
              ))}
              {!suspiciousIpsQuery.data?.rows.length ? (
                <p className='text-sm text-text-secondary'>{t('phase2.emptySuspiciousIps')}</p>
              ) : null}
            </div>
          )}
        </SectionCard>
      </div>

      {(selectedActor || selectedIp) ? (
        <SectionCard title={t('phase2.detailTitle')} description={selectedActor ? selectedActor : selectedIp}>
          {(selectedActor ? actorDetailQuery.isLoading : ipDetailQuery.isLoading) ? (
            <p className='text-sm text-text-secondary'>{t('phase2.loadingDetail')}</p>
          ) : (selectedActor ? actorDetailQuery.data?.rows : ipDetailQuery.data?.rows)?.length ? (
            <DetailsTable rows={(selectedActor ? actorDetailQuery.data?.rows : ipDetailQuery.data?.rows) || []} t={t} />
          ) : (
            <p className='text-sm text-text-secondary'>{t('phase2.emptyDetail')}</p>
          )}
        </SectionCard>
      ) : null}
    </div>
  );
}
