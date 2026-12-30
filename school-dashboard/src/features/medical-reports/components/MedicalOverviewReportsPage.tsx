'use client';

import { useMemo, useState } from 'react';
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
import {
  useMedicalActionQueue,
  useMedicalConditionFollowUp,
  useMedicalHighRiskStudents,
  useMedicalOperationalStudentDetail,
  useMedicalOverview,
  useMedicalOverviewBreakdown,
  useMedicalOverviewDetails,
  useMedicalRecurringIncidentFollowUp,
  useMedicalSeverityTrend,
  useMedicalOverviewTrend,
} from '@/lib/api/hooks/use-medical-reports';
import { useAllGradeLevels } from '@/lib/api/hooks/use-grade-levels';
import type {
  MedicalOverviewDetailRow,
  MedicalOverviewQueryDto,
  MedicalRiskLevel,
} from '@/types/medical-reports';

function todayString() {
  return new Date().toISOString().split('T')[0];
}

function daysAgoString(days: number) {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return date.toISOString().split('T')[0];
}

function createInitialFilters(): MedicalOverviewQueryDto {
  return {
    dateFrom: daysAgoString(29),
    dateTo: todayString(),
    timeGrain: 'day',
    sortBy: 'date',
    sortOrder: 'desc',
    page: 1,
    limit: 10,
  };
}

function formatPercent(value: number) {
  return `${value.toFixed(1)}%`;
}

function conditionTone(value: 'incident' | 'chronic' | 'medication' | 'general') {
  if (value === 'incident') return 'bg-error-50 text-error-700 dark:bg-error-500/15 dark:text-error-300';
  if (value === 'chronic') return 'bg-warning-50 text-warning-700 dark:bg-warning-500/15 dark:text-warning-300';
  if (value === 'medication') return 'bg-info-50 text-info-700 dark:bg-info-500/15 dark:text-info-300';
  return 'bg-surface-tertiary text-text-secondary';
}

function alertTone(value: 'info' | 'warning' | 'critical') {
  if (value === 'critical') return 'text-error-600';
  if (value === 'warning') return 'text-warning-600';
  return 'text-info-600';
}

function riskTone(value: MedicalRiskLevel) {
  if (value === 'high') return 'bg-error-50 text-error-700 dark:bg-error-500/15 dark:text-error-300';
  return 'bg-warning-50 text-warning-700 dark:bg-warning-500/15 dark:text-warning-300';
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
  rows: MedicalOverviewDetailRow[];
  t: ReturnType<typeof useTranslations>;
}) {
  const isAr = useLocale() === 'ar';
  const columns: ColumnDef<MedicalOverviewDetailRow>[] = [
    { id: 'date', header: t('table.date'), accessor: (row) => row.date },
    { id: 'studentName', header: t('table.student'), accessor: (row) => isAr ? row.studentNameAr || row.studentName : row.studentName, cell: (row) => <StudentNameWithCode name={isAr ? row.studentNameAr || row.studentName : row.studentName} code={row.studentCode} /> },
    { id: 'gradeLevelName', header: t('table.grade'), accessor: (row) => row.gradeLevelName || '-' },
    { id: 'className', header: t('table.class'), accessor: (row) => row.className || '-' },
    {
      id: 'conditionType',
      header: t('table.conditionType'),
      accessor: (row) => row.conditionType,
      cell: (row) => (
        <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${conditionTone(row.conditionType)}`}>
          {t(`conditionTypes.${row.conditionType}`)}
        </span>
      ),
    },
    {
      id: 'alertLevel',
      header: t('table.alertLevel'),
      accessor: (row) => row.alertLevel,
      cell: (row) => <span className={`font-medium ${alertTone(row.alertLevel)}`}>{t(`alertLevels.${row.alertLevel}`)}</span>,
    },
    {
      id: 'visitsInWindow',
      header: t('table.visits'),
      accessor: (row) => `${row.visitsInWindow}${row.recurringVisit ? '*' : ''}`,
    },
    { id: 'diagnosis', header: t('table.diagnosis'), accessor: (row) => row.diagnosis },
  ];

  return (
    <DataTable
      printTitle={t('title')}
      data={rows}
      columns={columns}
      getRowId={(row) => row.recordId}
      emptyState={{ title: t('states.emptyDetails') }}
      size='sm'
    />
  );
}

export default function MedicalOverviewReportsPage() {
  const t = useTranslations('medicalReports');
  const isAr = useLocale() === 'ar';
  const [draftFilters, setDraftFilters] = useState<MedicalOverviewQueryDto>(createInitialFilters);
  const [filters, setFilters] = useState<MedicalOverviewQueryDto>(createInitialFilters);
  const [selectedStudentId, setSelectedStudentId] = useState<string | undefined>(undefined);

  const gradeLevelsQuery = useAllGradeLevels();
  const overviewQuery = useMedicalOverview(filters);
  const trendQuery = useMedicalOverviewTrend(filters);
  const breakdownQuery = useMedicalOverviewBreakdown(filters);
  const detailsQuery = useMedicalOverviewDetails(filters);
  const actionQueueQuery = useMedicalActionQueue(filters);
  const highRiskQuery = useMedicalHighRiskStudents(filters);
  const followUpQuery = useMedicalConditionFollowUp(filters);
  const recurringQuery = useMedicalRecurringIncidentFollowUp(filters);
  const severityTrendQuery = useMedicalSeverityTrend(filters);
  const studentDetailQuery = useMedicalOperationalStudentDetail(selectedStudentId, filters);

  const summary = overviewQuery.data?.summary;

  const kpis = useMemo(() => {
    if (!summary) return [];

    return [
      { key: 'totalRecords', label: t('kpis.totalRecords'), value: summary.totalRecords },
      { key: 'incidentCount', label: t('kpis.incidentCount'), value: summary.incidentCount },
      {
        key: 'activeAlertCount',
        label: t('kpis.activeAlertCount'),
        value: summary.activeAlertCount,
        tone: summary.activeAlertCount > 0 ? ('warning' as const) : ('success' as const),
      },
      {
        key: 'healthOfficeLoadRate',
        label: t('kpis.healthOfficeLoadRate'),
        value: formatPercent(summary.healthOfficeLoadRate),
      },
    ];
  }, [summary, t]);

  const applyFilters = () => {
    setSelectedStudentId(undefined);
    setFilters({ ...draftFilters, page: 1 });
  };

  const resetFilters = () => {
    const initial = createInitialFilters();
    setDraftFilters(initial);
    setSelectedStudentId(undefined);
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

          <Select
            label={t('filters.gradeLevel')}
            options={[
              { value: '', label: t('filters.allGradeLevels') },
              ...((gradeLevelsQuery.data?.data || []).map((item) => ({ value: item.id, label: item.name })) ?? []),
            ]}
            value={draftFilters.gradeLevelId || ''}
            onChange={(value) =>
              setDraftFilters((prev) => ({ ...prev, gradeLevelId: value || undefined, classId: undefined }))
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

          <Select
            label={t('filters.conditionType')}
            options={[
              { value: '', label: t('filters.allConditionTypes') },
              { value: 'incident', label: t('conditionTypes.incident') },
              { value: 'chronic', label: t('conditionTypes.chronic') },
              { value: 'medication', label: t('conditionTypes.medication') },
              { value: 'general', label: t('conditionTypes.general') },
            ]}
            value={draftFilters.conditionType || ''}
            onChange={(value) =>
              setDraftFilters((prev) => ({
                ...prev,
                conditionType: (value || undefined) as MedicalOverviewQueryDto['conditionType'],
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
                timeGrain: value as MedicalOverviewQueryDto['timeGrain'],
              }))
            }
          />

          <Select
            label={t('filters.sortBy')}
            options={[
              { value: 'date', label: t('sort.date') },
              { value: 'alertLevel', label: t('sort.alertLevel') },
              { value: 'visitsInWindow', label: t('sort.visitsInWindow') },
              { value: 'conditionType', label: t('sort.conditionType') },
            ]}
            value={draftFilters.sortBy || 'date'}
            onChange={(value) =>
              setDraftFilters((prev) => ({ ...prev, sortBy: value as MedicalOverviewQueryDto['sortBy'] }))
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
                sortOrder: value as MedicalOverviewQueryDto['sortOrder'],
              }))
            }
          />
        </div>

        <div className='mt-4 flex flex-wrap gap-3'>
          <Button onClick={applyFilters}>{t('actions.applyFilters')}</Button>
          <Button variant='outline' onClick={resetFilters}>{t('actions.resetFilters')}</Button>
        </div>
      </SectionCard>

      {overviewQuery.error ||
      trendQuery.error ||
      breakdownQuery.error ||
      detailsQuery.error ||
      actionQueueQuery.error ||
      highRiskQuery.error ||
      followUpQuery.error ||
      recurringQuery.error ||
      severityTrendQuery.error ||
      studentDetailQuery.error ? (
        <Alert variant='error' title={t('states.errorTitle')} message={t('states.errorMessage')} />
      ) : null}

      <ListKpiBar items={kpis} loading={overviewQuery.isLoading} />

      {summary ? (
        <SectionCard title={t('summary.title')} description={t('summary.description')}>
          <div className='grid gap-4 md:grid-cols-2 xl:grid-cols-4'>
            <div className='rounded-xl border border-border-light bg-surface-elevated p-4'>
              <p className='text-sm text-text-secondary'>{t('summary.chronicConditionCount')}</p>
              <p className='mt-2 text-2xl font-semibold text-warning-600'>{summary.chronicConditionCount}</p>
            </div>
            <div className='rounded-xl border border-border-light bg-surface-elevated p-4'>
              <p className='text-sm text-text-secondary'>{t('summary.medicationFlagCount')}</p>
              <p className='mt-2 text-2xl font-semibold text-info-500'>{summary.medicationFlagCount}</p>
            </div>
            <div className='rounded-xl border border-border-light bg-surface-elevated p-4'>
              <p className='text-sm text-text-secondary'>{t('summary.recurringVisitorCount')}</p>
              <p className='mt-2 text-2xl font-semibold text-warning-500'>{summary.recurringVisitorCount}</p>
            </div>
            <div className='rounded-xl border border-border-light bg-surface-elevated p-4'>
              <p className='text-sm text-text-secondary'>{t('summary.studentsWithVisits')}</p>
              <p className='mt-2 text-2xl font-semibold text-success-600'>{summary.studentsWithVisits}</p>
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
                    <p>{t('trend.totalRecords', { count: point.totalRecords })}</p>
                    <p>{t('trend.incidentCount', { count: point.incidentCount })}</p>
                    <p>{t('trend.activeAlerts', { count: point.activeAlerts })}</p>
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
                <h3 className='mb-3 text-sm font-semibold text-text-primary'>{t('breakdown.byGrade')}</h3>
                {(breakdownQuery.data?.breakdown.byGrade || []).slice(0, 5).map((row) => (
                  <div key={row.gradeLevelId} className='mb-2 flex items-center justify-between text-sm'>
                    <span className='text-text-primary'>{row.gradeLevelName}</span>
                    <span className='text-text-secondary'>{row.records}</span>
                  </div>
                ))}
                {!(breakdownQuery.data?.breakdown.byGrade || []).length ? (
                  <p className='text-sm text-text-secondary'>{t('states.noBreakdownData')}</p>
                ) : null}
              </div>

              <div className='rounded-xl border border-border-light bg-surface-elevated p-4'>
                <h3 className='mb-3 text-sm font-semibold text-text-primary'>{t('breakdown.byClass')}</h3>
                {(breakdownQuery.data?.breakdown.byClass || []).slice(0, 5).map((row) => (
                  <div key={row.classId} className='mb-2 flex items-center justify-between text-sm'>
                    <span className='text-text-primary'>{row.className}</span>
                    <span className='text-text-secondary'>{row.records}</span>
                  </div>
                ))}
                {!(breakdownQuery.data?.breakdown.byClass || []).length ? (
                  <p className='text-sm text-text-secondary'>{t('states.noBreakdownData')}</p>
                ) : null}
              </div>

              <div className='rounded-xl border border-border-light bg-surface-elevated p-4'>
                <h3 className='mb-3 text-sm font-semibold text-text-primary'>{t('breakdown.byConditionType')}</h3>
                {(breakdownQuery.data?.breakdown.byConditionType || []).slice(0, 5).map((row) => (
                  <div key={row.conditionType} className='mb-2 flex items-center justify-between text-sm'>
                    <span className='text-text-primary'>{t(`conditionTypes.${row.conditionType}`)}</span>
                    <span className='text-text-secondary'>{row.records}</span>
                  </div>
                ))}
                {!(breakdownQuery.data?.breakdown.byConditionType || []).length ? (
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

      <div className='grid gap-6 xl:grid-cols-2'>
        <SectionCard title={t('phase2.actionQueue.title')} description={t('phase2.actionQueue.description')}>
          {actionQueueQuery.isLoading ? (
            <p className='text-sm text-text-secondary'>{t('phase2.states.loadingActionQueue')}</p>
          ) : actionQueueQuery.data?.rows.length ? (
            <div className='space-y-3'>
              <div className='grid gap-3 md:grid-cols-2'>
                <div className='rounded-lg border border-border-light bg-surface-elevated p-3 text-sm'>
                  <p className='text-text-secondary'>{t('phase2.actionQueue.totalItems')}</p>
                  <p className='mt-1 text-lg font-semibold text-text-primary'>
                    {actionQueueQuery.data.summary.totalActionItems}
                  </p>
                </div>
                <div className='rounded-lg border border-border-light bg-surface-elevated p-3 text-sm'>
                  <p className='text-text-secondary'>{t('phase2.actionQueue.criticalItems')}</p>
                  <p className='mt-1 text-lg font-semibold text-error-600'>
                    {actionQueueQuery.data.summary.criticalItems}
                  </p>
                </div>
              </div>
              {actionQueueQuery.data.rows.slice(0, 8).map((row) => (
                <div key={row.recordId} className='rounded-lg border border-border-light bg-surface-elevated p-3 text-sm'>
                  <div className='flex items-center justify-between gap-3'>
                    <p className='font-medium text-text-primary'><StudentNameWithCode name={isAr ? row.studentNameAr || row.studentName : row.studentName} code={row.studentCode} /></p>
                    <p className='text-text-secondary'>
                      {t('phase2.actionQueue.riskScore', { value: row.riskScore })}
                    </p>
                  </div>
                  <p className='mt-1 text-xs text-text-secondary'>
                    {row.date} · {t(`conditionTypes.${row.conditionType}`)} · {t(`alertLevels.${row.alertLevel}`)}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <p className='text-sm text-text-secondary'>{t('phase2.states.emptyActionQueue')}</p>
          )}
        </SectionCard>

        <SectionCard title={t('phase2.highRisk.title')} description={t('phase2.highRisk.description')}>
          {highRiskQuery.isLoading ? (
            <p className='text-sm text-text-secondary'>{t('phase2.states.loadingHighRisk')}</p>
          ) : highRiskQuery.data?.rows.length ? (
            <div className='space-y-2'>
              {highRiskQuery.data.rows.slice(0, 10).map((row) => (
                <button
                  key={row.studentId}
                  type='button'
                  onClick={() => setSelectedStudentId(row.studentId)}
                  className='w-full rounded-lg border border-border-light bg-surface-elevated p-3 text-start text-sm transition hover:bg-surface-tertiary'
                >
                  <div className='flex items-center justify-between gap-3'>
                    <p className='font-medium text-text-primary'><StudentNameWithCode name={isAr ? row.studentNameAr || row.studentName : row.studentName} code={row.studentCode} /></p>
                    <span className={`rounded-full px-2 py-0.5 text-xs ${riskTone(row.riskLevel)}`}>
                      {t(`phase2.highRisk.levels.${row.riskLevel}`)}
                    </span>
                  </div>
                  <p className='mt-1 text-xs text-text-secondary'>
                    {t('phase2.highRisk.incidents', { count: row.incidentCount })} · {t('phase2.highRisk.chronic', { count: row.chronicCount })} · {t('phase2.highRisk.medication', { count: row.medicationCount })}
                  </p>
                </button>
              ))}
            </div>
          ) : (
            <p className='text-sm text-text-secondary'>{t('phase2.states.emptyHighRisk')}</p>
          )}
        </SectionCard>
      </div>

      <div className='grid gap-6 xl:grid-cols-2'>
        <SectionCard title={t('phase2.followUp.title')} description={t('phase2.followUp.description')}>
          {followUpQuery.isLoading ? (
            <p className='text-sm text-text-secondary'>{t('phase2.states.loadingFollowUp')}</p>
          ) : followUpQuery.data?.rows.length ? (
            <div className='space-y-2'>
              {followUpQuery.data.rows.slice(0, 10).map((row) => (
                <div key={row.studentId} className='rounded-lg border border-border-light bg-surface-elevated p-3 text-sm'>
                  <div className='flex items-center justify-between gap-3'>
                    <p className='font-medium text-text-primary'><StudentNameWithCode name={isAr ? row.studentNameAr || row.studentName : row.studentName} code={row.studentCode} /></p>
                    <p className={row.followUpSeverity === 'critical' ? 'text-error-600' : 'text-warning-600'}>
                      {t(`alertLevels.${row.followUpSeverity}`)}
                    </p>
                  </div>
                  <p className='mt-1 text-xs text-text-secondary'>
                    {t('phase2.followUp.chronicRecords', { count: row.chronicRecords })} · {t('phase2.followUp.medicationRecords', { count: row.medicationRecords })} · {row.lastRecordDate}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <p className='text-sm text-text-secondary'>{t('phase2.states.emptyFollowUp')}</p>
          )}
        </SectionCard>

        <SectionCard title={t('phase2.recurring.title')} description={t('phase2.recurring.description')}>
          {recurringQuery.isLoading ? (
            <p className='text-sm text-text-secondary'>{t('phase2.states.loadingRecurring')}</p>
          ) : recurringQuery.data?.rows.length ? (
            <div className='space-y-2'>
              {recurringQuery.data.rows.slice(0, 10).map((row) => (
                <div key={row.studentId} className='rounded-lg border border-border-light bg-surface-elevated p-3 text-sm'>
                  <div className='flex items-center justify-between gap-3'>
                    <p className='font-medium text-text-primary'><StudentNameWithCode name={isAr ? row.studentNameAr || row.studentName : row.studentName} code={row.studentCode} /></p>
                    <p className='text-text-secondary'>
                      {t('phase2.recurring.incidentCount', { count: row.incidentRecords })}
                    </p>
                  </div>
                  <p className='mt-1 text-xs text-text-secondary'>
                    {t('phase2.recurring.criticalIncidents', { count: row.criticalIncidents })} · {row.lastIncidentDate}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <p className='text-sm text-text-secondary'>{t('phase2.states.emptyRecurring')}</p>
          )}
        </SectionCard>
      </div>

      <div className='grid gap-6 xl:grid-cols-2'>
        <SectionCard title={t('phase2.severityTrend.title')} description={t('phase2.severityTrend.description')}>
          {severityTrendQuery.isLoading ? (
            <p className='text-sm text-text-secondary'>{t('phase2.states.loadingSeverityTrend')}</p>
          ) : severityTrendQuery.data?.trend.length ? (
            <div className='space-y-2'>
              {severityTrendQuery.data.trend.map((row) => (
                <div key={row.bucketKey} className='rounded-lg border border-border-light bg-surface-elevated p-3 text-sm'>
                  <p className='font-medium text-text-primary'>{row.label}</p>
                  <p className='mt-1 text-xs text-text-secondary'>
                    {t('phase2.severityTrend.infoCount', { count: row.infoCount })} · {t('phase2.severityTrend.warningCount', { count: row.warningCount })} · {t('phase2.severityTrend.criticalCount', { count: row.criticalCount })}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <p className='text-sm text-text-secondary'>{t('phase2.states.emptySeverityTrend')}</p>
          )}
        </SectionCard>

        <SectionCard title={t('phase2.studentDetail.title')} description={t('phase2.studentDetail.description')}>
          {!selectedStudentId ? (
            <p className='text-sm text-text-secondary'>{t('phase2.studentDetail.selectStudent')}</p>
          ) : studentDetailQuery.isLoading ? (
            <p className='text-sm text-text-secondary'>{t('phase2.states.loadingStudentDetail')}</p>
          ) : studentDetailQuery.data?.rows.length ? (
            <div className='space-y-2'>
              <p className='text-sm font-medium text-text-primary'>
                <StudentNameWithCode name={isAr ? studentDetailQuery.data.summary.studentNameAr || studentDetailQuery.data.summary.studentName : studentDetailQuery.data.summary.studentName} code={studentDetailQuery.data.summary.studentCode} /> · {t(`phase2.highRisk.levels.${studentDetailQuery.data.summary.riskLevel}`)}
              </p>
              {studentDetailQuery.data.rows.slice(0, 10).map((row) => (
                <div key={row.recordId} className='rounded-lg border border-border-light bg-surface-elevated p-3 text-xs'>
                  <div className='flex items-center justify-between gap-2'>
                    <span className='font-medium text-text-primary'>{row.date}</span>
                    <span className={alertTone(row.alertLevel)}>{t(`alertLevels.${row.alertLevel}`)}</span>
                  </div>
                  <p className='mt-1 text-text-secondary'>{row.diagnosis}</p>
                </div>
              ))}
            </div>
          ) : (
            <p className='text-sm text-text-secondary'>{t('phase2.states.emptyStudentDetail')}</p>
          )}
        </SectionCard>
      </div>
    </div>
  );
}

