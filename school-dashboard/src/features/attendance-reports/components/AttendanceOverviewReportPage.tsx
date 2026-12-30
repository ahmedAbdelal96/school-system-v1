'use client';

import { useMemo, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import ListKpiBar from '@/components/ui/kpi/ListKpiBar';
import Input from '@/components/ui/input';
import Select from '@/components/form/Select';
import AsyncFilterCombobox from '@/components/form/AsyncFilterCombobox';
import { searchClassOptions } from '@/lib/api/entity-lookups';
import Button from '@/components/ui/button/Button';
import { ExcelButton, PrintButton, PrintTable } from '@/features/printing';
import Alert from '@/components/ui/alert/Alert';
import {
  useAttendanceOverviewBreakdown,
  useAttendanceOverviewSummary,
  useAttendanceOverviewTrend,
} from '@/lib/api/hooks/use-attendance-reports';
import { useAllAcademicYears } from '@/lib/api/hooks/use-academic-years';
import { useAcademicTerms as useAcademicTermsByYear } from '@/lib/api/hooks/use-academic-terms';
import { useAllGradeLevels } from '@/lib/api/hooks/use-grade-levels';
import type {
  AttendanceOverviewContextType,
  AttendanceOverviewQueryDto,
  ClassBreakdown,
  GradeLevelBreakdown,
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

function createInitialFilters(): AttendanceOverviewQueryDto {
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
    default:
      return code;
  }
}

function SectionCard({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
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

function TrendList({ points, t }: { points: SchoolAttendanceTrendPoint[]; t: ReturnType<typeof useTranslations> }) {
  if (points.length === 0) {
    return <p className='text-sm text-text-secondary'>{t('states.noTrendData')}</p>;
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

function BreakdownList({
  items,
  title,
  emptyText,
  renderMeta,
}: {
  items: Array<GradeLevelBreakdown | ClassBreakdown>;
  title: string;
  emptyText: string;
  renderMeta: (item: GradeLevelBreakdown | ClassBreakdown) => string | null;
}) {
  return (
    <div className='rounded-xl border border-border-light bg-surface-elevated p-4'>
      <h3 className='mb-3 text-sm font-semibold text-text-primary'>{title}</h3>
      {items.length === 0 ? (
        <p className='text-sm text-text-secondary'>{emptyText}</p>
      ) : (
        <div className='space-y-3'>
          {items.map((item) => {
            const meta = renderMeta(item);
            return (
              <div key={'classId' in item ? item.classId : item.gradeLevelId} className='space-y-1'>
                <div className='flex items-center justify-between gap-3 text-sm'>
                  <div>
                    <p className='font-medium text-text-primary'>
                      {'classId' in item ? item.className : item.gradeLevelName}
                    </p>
                    {meta ? <p className='text-xs text-text-secondary'>{meta}</p> : null}
                  </div>
                  <span className='text-text-secondary'>{formatPercent(item.attendanceRate)}</span>
                </div>
                <div className='h-2 overflow-hidden rounded-full bg-surface-tertiary'>
                  <div
                    className='h-full rounded-full bg-info-500'
                    style={{ width: `${Math.max(0, Math.min(100, item.attendanceRate))}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function AttendanceOverviewReportPage() {
  const t = useTranslations('attendanceReports');
  const isAr = useLocale().startsWith('ar');
  const [draftFilters, setDraftFilters] = useState<AttendanceOverviewQueryDto>(createInitialFilters);
  const [filters, setFilters] = useState<AttendanceOverviewQueryDto>(createInitialFilters);

  const academicYearsQuery = useAllAcademicYears();
  const termsQuery = useAcademicTermsByYear(draftFilters.academicYearId || '');
  const gradeLevelsQuery = useAllGradeLevels({ includeDeleted: false });
  const summaryQuery = useAttendanceOverviewSummary(filters);
  const trendQuery = useAttendanceOverviewTrend(filters);
  const breakdownQuery = useAttendanceOverviewBreakdown(filters);

  const summary = summaryQuery.data?.summary;
  const hasNoData = summary && summary.totalRecords === 0;

  const kpis = useMemo(() => {
    if (!summary) return [];

    return [
      {
        key: 'overall',
        label: t('kpis.overallRate'),
        value: formatPercent(summary.overallAttendanceRate),
        tone: summary.overallAttendanceRate >= (filters.threshold || 90) ? ('success' as const) : ('warning' as const),
      },
      {
        key: 'students',
        label: t('kpis.totalStudents'),
        value: summary.totalStudents,
        tone: 'default' as const,
      },
      {
        key: 'records',
        label: t('kpis.totalRecords'),
        value: summary.totalRecords,
        tone: 'info' as const,
      },
      {
        key: 'late',
        label: t('kpis.lateCount'),
        value: summary.lateCount,
        tone: summary.lateCount > 0 ? ('warning' as const) : ('default' as const),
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

  const applyFilters = () => {
    setFilters({ ...draftFilters });
  };

  const resetFilters = () => {
    const initial = createInitialFilters();
    setDraftFilters(initial);
    setFilters(initial);
  };

  return (
    <div className='space-y-6'>
      <div className='flex flex-wrap items-start justify-between gap-3'>
        <div className='space-y-2'>
          <h1 className='text-2xl font-bold tracking-tight text-text-primary'>{t('title')}</h1>
          <p className='text-sm text-text-secondary'>{t('description')}</p>
        </div>
        <div className='flex flex-wrap gap-2'>
          <PrintButton
            title={t('title')}
            contextLines={[`${filters.dateFrom ?? ''} — ${filters.dateTo ?? ''}`]}
            overview={kpis.map((kpi) => ({ label: kpi.label, value: String(kpi.value) }))}
            documentType='attendance-overview-report'
            disabled={!summary}
            content={
              <PrintTable
                headers={[t('trend.title'), t('kpis.overallRate'), t('summary.presentCount'), t('summary.absentCount'), t('kpis.lateCount')]}
                align={['start', 'center', 'center', 'center', 'center']}
                rows={(trendQuery.data?.trend || []).map((point) => [
                  point.label,
                  formatPercent(point.attendanceRate),
                  String(point.presentCount),
                  String(point.absentCount),
                  String(point.lateCount),
                ])}
              />
            }
          />
          <ExcelButton
            filename={t('title')}
            disabled={!summary}
            sheets={() => [
              {
                name: t('title'),
                title: t('title'),
                contextLines: [`${filters.dateFrom ?? ''} — ${filters.dateTo ?? ''}`],
                headers: [t('trend.title'), t('kpis.overallRate'), t('summary.presentCount'), t('summary.absentCount'), t('kpis.lateCount')],
                rows: (trendQuery.data?.trend || []).map((point) => [
                  point.label,
                  formatPercent(point.attendanceRate),
                  point.presentCount,
                  point.absentCount,
                  point.lateCount,
                ]),
              },
            ]}
          />
        </div>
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
            label={t('filters.academicYear')}
            options={academicYearOptions}
            value={draftFilters.academicYearId || ''}
            onChange={(value) =>
              setDraftFilters((prev) => ({
                ...prev,
                academicYearId: value || undefined,
                termId: undefined,
              }))
            }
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

          <Select
            label={t('filters.contextType')}
            options={contextOptions}
            value={draftFilters.contextType || ''}
            onChange={(value) =>
              setDraftFilters((prev) => ({ ...prev, contextType: (value || undefined) as AttendanceOverviewContextType | undefined }))
            }
          />

          <Select
            label={t('filters.timeGrain')}
            options={timeGrainOptions}
            value={draftFilters.timeGrain || 'day'}
            onChange={(value) => setDraftFilters((prev) => ({ ...prev, timeGrain: value as AttendanceOverviewQueryDto['timeGrain'] }))}
          />
        </div>

        <div className='mt-4 flex flex-wrap gap-3'>
          <Button onClick={applyFilters}>{t('actions.applyFilters')}</Button>
          <Button variant='outline' onClick={resetFilters}>{t('actions.resetFilters')}</Button>
        </div>
      </SectionCard>

      {summaryQuery.error ? (
        <Alert
          variant='error'
          title={t('states.errorTitle')}
          message={(summaryQuery.error as Error).message || t('states.errorMessage')}
        />
      ) : null}

      <ListKpiBar items={kpis} loading={summaryQuery.isLoading} />

      {summary && !summaryQuery.isLoading ? (
        <SectionCard title={t('summary.title')} description={t('summary.description', { school: summary.schoolName })}>
          {hasNoData ? (
            <Alert variant='info' title={t('states.emptyTitle')} message={t('states.emptyMessage')} />
          ) : (
            <div className='grid gap-4 md:grid-cols-2 xl:grid-cols-4'>
              <div className='rounded-xl border border-border-light bg-surface-elevated p-4'>
                <p className='text-sm text-text-secondary'>{t('summary.presentCount')}</p>
                <p className='mt-2 text-2xl font-semibold text-success-600'>{summary.presentCount}</p>
              </div>
              <div className='rounded-xl border border-border-light bg-surface-elevated p-4'>
                <p className='text-sm text-text-secondary'>{t('summary.absentCount')}</p>
                <p className='mt-2 text-2xl font-semibold text-error-600'>{summary.absentCount}</p>
              </div>
              <div className='rounded-xl border border-border-light bg-surface-elevated p-4'>
                <p className='text-sm text-text-secondary'>{t('summary.dailyMovementRate')}</p>
                <p className='mt-2 text-2xl font-semibold text-text-primary'>{formatPercent(summary.dailyMovementRate)}</p>
              </div>
              <div className='rounded-xl border border-border-light bg-surface-elevated p-4'>
                <p className='text-sm text-text-secondary'>{t('summary.classSessionRate')}</p>
                <p className='mt-2 text-2xl font-semibold text-text-primary'>{formatPercent(summary.classSessionRate)}</p>
              </div>
            </div>
          )}

          {summaryQuery.data?.alerts?.length ? (
            <div className='mt-4 space-y-3'>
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
        </SectionCard>
      ) : null}

      <div className='grid gap-6 xl:grid-cols-2'>
        <SectionCard title={t('trend.title')} description={t('trend.description')}>
          {trendQuery.isLoading ? (
            <p className='text-sm text-text-secondary'>{t('states.loadingTrend')}</p>
          ) : trendQuery.error ? (
            <Alert variant='error' title={t('states.errorTitle')} message={t('states.trendError')} />
          ) : (
            <TrendList points={trendQuery.data?.trend || []} t={t} />
          )}
        </SectionCard>

        <SectionCard title={t('breakdown.contextTitle')} description={t('breakdown.contextDescription')}>
          {breakdownQuery.isLoading ? (
            <p className='text-sm text-text-secondary'>{t('states.loadingBreakdown')}</p>
          ) : breakdownQuery.error ? (
            <Alert variant='error' title={t('states.errorTitle')} message={t('states.breakdownError')} />
          ) : breakdownQuery.data?.breakdown.byContextType.length ? (
            <div className='space-y-3'>
              {breakdownQuery.data.breakdown.byContextType.map((item) => (
                <div key={item.contextType} className='rounded-xl border border-border-light bg-surface-elevated p-4'>
                  <div className='flex items-center justify-between gap-3'>
                    <div>
                      <p className='font-medium text-text-primary'>
                        {item.contextType === 'DAILY_MOVEMENT' ? t('context.dailyMovement') : t('context.classSession')}
                      </p>
                      <p className='text-xs text-text-secondary'>{t('breakdown.records', { count: item.totalRecords })}</p>
                    </div>
                    <p className='text-lg font-semibold text-text-primary'>{formatPercent(item.attendanceRate)}</p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className='text-sm text-text-secondary'>{t('states.noBreakdownData')}</p>
          )}
        </SectionCard>
      </div>

      <div className='grid gap-6 xl:grid-cols-2'>
        <BreakdownList
          title={t('breakdown.gradeTitle')}
          emptyText={t('states.noBreakdownData')}
          items={(breakdownQuery.data?.breakdown.byGradeLevel || []).slice(0, 6)}
          renderMeta={(item) => ('stage' in item ? item.stage || null : null)}
        />

        <BreakdownList
          title={t('breakdown.classTitle')}
          emptyText={t('states.noBreakdownData')}
          items={(breakdownQuery.data?.breakdown.byClass || []).slice(0, 6)}
          renderMeta={(item) => ('gradeLevelName' in item ? item.gradeLevelName || null : null)}
        />
      </div>
    </div>
  );
}
