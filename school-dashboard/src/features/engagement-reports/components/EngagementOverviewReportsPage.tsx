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
  useEngagementOverview,
  useEngagementOverviewBreakdown,
  useEngagementOverviewDetails,
  useEngagementOverviewTrend,
} from '@/lib/api/hooks/use-engagement-reports';
import type { EngagementOverviewDetailRow, EngagementOverviewQueryDto } from '@/types/engagement-reports';

function todayString() {
  return new Date().toISOString().split('T')[0];
}

function daysAgoString(days: number) {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return date.toISOString().split('T')[0];
}

function createInitialFilters(): EngagementOverviewQueryDto {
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

function formatPercent(value: number) {
  return `${value.toFixed(1)}%`;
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

function DetailsTable({ rows, t }: { rows: EngagementOverviewDetailRow[]; t: ReturnType<typeof useTranslations> }) {
  const columns: ColumnDef<EngagementOverviewDetailRow>[] = [
    { id: 'channel', header: t('table.channel'), accessor: (row) => t(`channels.${row.channel}`) },
    { id: 'type', header: t('table.type'), accessor: (row) => row.type },
    { id: 'title', header: t('table.title'), accessor: (row) => row.title },
    { id: 'audience', header: t('table.audience'), accessor: (row) => row.audience },
    { id: 'engagementRate', header: t('table.engagementRate'), accessor: (row) => formatPercent(row.engagementRate) },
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
    { id: 'reason', header: t('table.reason'), accessor: (row) => row.reason },
  ];

  return (
    <DataTable
      printTitle={t('title')}
      data={rows}
      columns={columns}
      getRowId={(row) => `${row.channel}-${row.id}`}
      emptyState={{ title: t('states.emptyDetails') }}
      size='sm'
    />
  );
}

export default function EngagementOverviewReportsPage() {
  const t = useTranslations('engagementReports');
  const [draftFilters, setDraftFilters] = useState<EngagementOverviewQueryDto>(createInitialFilters);
  const [filters, setFilters] = useState<EngagementOverviewQueryDto>(createInitialFilters);

  const overviewQuery = useEngagementOverview(filters);
  const trendQuery = useEngagementOverviewTrend(filters);
  const breakdownQuery = useEngagementOverviewBreakdown(filters);
  const detailsQuery = useEngagementOverviewDetails(filters);

  const summary = overviewQuery.data?.summary;

  const kpis = useMemo(() => {
    if (!summary) return [];

    return [
      {
        key: 'announcementReadRate',
        label: t('kpis.announcementReadRate'),
        value: formatPercent(summary.announcementReadRate),
      },
      {
        key: 'notificationDeliveryRate',
        label: t('kpis.notificationDeliveryRate'),
        value: formatPercent(summary.notificationDeliveryRate),
      },
      {
        key: 'notificationReadRate',
        label: t('kpis.notificationReadRate'),
        value: formatPercent(summary.notificationReadRate),
      },
      {
        key: 'messagingAdoptionRate',
        label: t('kpis.messagingAdoptionRate'),
        value: formatPercent(summary.messagingAdoptionRate),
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
            label={t('filters.channel')}
            options={[
              { value: '', label: t('filters.allChannels') },
              { value: 'announcements', label: t('channels.announcements') },
              { value: 'notifications', label: t('channels.notifications') },
              { value: 'messaging', label: t('channels.messaging') },
            ]}
            value={draftFilters.channel || ''}
            onChange={(value) => setDraftFilters((prev) => ({ ...prev, channel: (value || undefined) as EngagementOverviewQueryDto['channel'] }))}
          />

          <Select
            label={t('filters.timeGrain')}
            options={[
              { value: 'day', label: t('timeGrain.day') },
              { value: 'week', label: t('timeGrain.week') },
              { value: 'month', label: t('timeGrain.month') },
            ]}
            value={draftFilters.timeGrain || 'day'}
            onChange={(value) => setDraftFilters((prev) => ({ ...prev, timeGrain: value as EngagementOverviewQueryDto['timeGrain'] }))}
          />

          <Select
            label={t('filters.sortBy')}
            options={[
              { value: 'createdAt', label: t('sort.createdAt') },
              { value: 'engagementRate', label: t('sort.engagementRate') },
              { value: 'audience', label: t('sort.audience') },
              { value: 'channel', label: t('sort.channel') },
            ]}
            value={draftFilters.sortBy || 'createdAt'}
            onChange={(value) => setDraftFilters((prev) => ({ ...prev, sortBy: value as EngagementOverviewQueryDto['sortBy'] }))}
          />

          <Select
            label={t('filters.sortOrder')}
            options={[
              { value: 'desc', label: t('sort.desc') },
              { value: 'asc', label: t('sort.asc') },
            ]}
            value={draftFilters.sortOrder || 'desc'}
            onChange={(value) => setDraftFilters((prev) => ({ ...prev, sortOrder: value as EngagementOverviewQueryDto['sortOrder'] }))}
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
              <p className='text-sm text-text-secondary'>{t('summary.announcementCount')}</p>
              <p className='mt-2 text-2xl font-semibold text-info-500'>{summary.announcementCount}</p>
            </div>
            <div className='rounded-xl border border-border-light bg-surface-elevated p-4'>
              <p className='text-sm text-text-secondary'>{t('summary.notificationCount')}</p>
              <p className='mt-2 text-2xl font-semibold text-info-500'>{summary.notificationCount}</p>
            </div>
            <div className='rounded-xl border border-border-light bg-surface-elevated p-4'>
              <p className='text-sm text-text-secondary'>{t('summary.messagingChatCount')}</p>
              <p className='mt-2 text-2xl font-semibold text-info-500'>{summary.messagingChatCount}</p>
            </div>
            <div className='rounded-xl border border-border-light bg-surface-elevated p-4'>
              <p className='text-sm text-text-secondary'>{t('summary.messagingMessageCount')}</p>
              <p className='mt-2 text-2xl font-semibold text-info-500'>{summary.messagingMessageCount}</p>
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
                  <div className='mt-2 grid gap-2 text-xs text-text-secondary sm:grid-cols-3'>
                    <p>{t('trend.announcements', { count: point.announcements })}</p>
                    <p>{t('trend.notifications', { count: point.notifications })}</p>
                    <p>{t('trend.messages', { count: point.messages })}</p>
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
                <h3 className='mb-3 text-sm font-semibold text-text-primary'>{t('breakdown.byChannel')}</h3>
                {(breakdownQuery.data?.breakdown.byChannel || []).map((row) => (
                  <div key={row.channel} className='mb-2 flex items-center justify-between text-sm'>
                    <span className='text-text-primary'>{t(`channels.${row.channel}`)}</span>
                    <span className='text-text-secondary'>{formatPercent(row.rate)}</span>
                  </div>
                ))}
                {!(breakdownQuery.data?.breakdown.byChannel || []).length ? <p className='text-sm text-text-secondary'>{t('states.noBreakdownData')}</p> : null}
              </div>

              <div className='rounded-xl border border-border-light bg-surface-elevated p-4'>
                <h3 className='mb-3 text-sm font-semibold text-text-primary'>{t('breakdown.byType')}</h3>
                {(breakdownQuery.data?.breakdown.byType || []).slice(0, 6).map((row) => (
                  <div key={`${row.channel}-${row.type}`} className='mb-2 flex items-center justify-between text-sm'>
                    <span className='truncate text-text-primary'>{row.type}</span>
                    <span className='text-text-secondary'>{row.count}</span>
                  </div>
                ))}
                {!(breakdownQuery.data?.breakdown.byType || []).length ? <p className='text-sm text-text-secondary'>{t('states.noBreakdownData')}</p> : null}
              </div>

              <div className='rounded-xl border border-border-light bg-surface-elevated p-4'>
                <h3 className='mb-3 text-sm font-semibold text-text-primary'>{t('breakdown.byAudience')}</h3>
                {(breakdownQuery.data?.breakdown.byAudience || []).slice(0, 6).map((row) => (
                  <div key={row.audience} className='mb-2 flex items-center justify-between text-sm'>
                    <span className='truncate text-text-primary'>{row.audience}</span>
                    <span className='text-text-secondary'>{row.count}</span>
                  </div>
                ))}
                {!(breakdownQuery.data?.breakdown.byAudience || []).length ? <p className='text-sm text-text-secondary'>{t('states.noBreakdownData')}</p> : null}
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
    </div>
  );
}
