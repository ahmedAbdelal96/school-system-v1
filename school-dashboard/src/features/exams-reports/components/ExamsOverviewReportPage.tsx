'use client';

import { useMemo, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import ListKpiBar from '@/components/ui/kpi/ListKpiBar';
import Input from '@/components/ui/input';
import Select from '@/components/form/Select';
import AsyncFilterCombobox from '@/components/form/AsyncFilterCombobox';
import { searchClassOptions, searchSubjectOptions } from '@/lib/api/entity-lookups';
import Button from '@/components/ui/button/Button';
import { ExcelButton, PrintButton, PrintTable } from '@/features/printing';
import Alert from '@/components/ui/alert/Alert';
import {
  useExamsOverviewBreakdown,
  useExamsOverviewSummary,
  useExamsOverviewTrend,
} from '@/lib/api/hooks/use-exams-reports';
import { useAllAcademicYears } from '@/lib/api/hooks/use-academic-years';
import { useAcademicTerms } from '@/lib/api/hooks/use-academic-terms';
import { ExamType } from '@/types/exam';
import type {
  ClassExamBreakdown,
  ExamOverviewQueryDto,
  ExamOverviewStatus,
  ExamTypeBreakdown,
  SchoolExamOverviewTrendPoint,
  SubjectExamBreakdown,
} from '@/types/exams-reports';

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

function createInitialFilters(): ExamOverviewQueryDto {
  return {
    dateFrom: daysAgoString(29),
    dateTo: todayString(),
    timeGrain: 'day',
    threshold: 80,
  };
}

function getAlertTitle(code: string, t: ReturnType<typeof useTranslations>) {
  switch (code) {
    case 'NO_DATA':
      return t('alerts.NO_DATA.title');
    case 'READINESS_BELOW_THRESHOLD':
      return t('alerts.READINESS_BELOW_THRESHOLD.title');
    case 'RESULTS_PENDING':
      return t('alerts.RESULTS_PENDING.title');
    case 'ROOM_ASSIGNMENT_MISSING':
      return t('alerts.ROOM_ASSIGNMENT_MISSING.title');
    default:
      return code;
  }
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

function TrendList({
  points,
  t,
}: {
  points: SchoolExamOverviewTrendPoint[];
  t: ReturnType<typeof useTranslations>;
}) {
  if (points.length === 0) {
    return <p className='text-sm text-text-secondary'>{t('states.noTrendData')}</p>;
  }

  return (
    <div className='space-y-3'>
      {points.map((point) => (
        <div key={point.bucketKey} className='space-y-1'>
          <div className='flex items-center justify-between gap-3 text-sm'>
            <span className='font-medium text-text-primary'>{point.label}</span>
            <span className='text-text-secondary'>
              {t('trend.examsCount', { count: point.totalExams })}
            </span>
          </div>
          <div className='h-2 overflow-hidden rounded-full bg-surface-tertiary'>
            <div
              className='h-full rounded-full bg-primary transition-all'
              style={{ width: `${Math.max(0, Math.min(100, point.totalExams === 0 ? 0 : (point.readyExams / point.totalExams) * 100))}%` }}
            />
          </div>
          <div className='flex flex-wrap gap-3 text-xs text-text-secondary'>
            <span>{t('trend.upcoming', { count: point.upcomingExams })}</span>
            <span>{t('trend.completed', { count: point.completedExams })}</span>
            <span>{t('trend.ready', { count: point.readyExams })}</span>
            <span>{t('trend.withResults', { count: point.examsWithResults })}</span>
          </div>
        </div>
      ))}
    </div>
  );
}

function BreakdownList({
  title,
  emptyText,
  items,
  renderPrimary,
  renderMeta,
  renderMetric,
  itemKey,
}: {
  title: string;
  emptyText: string;
  items: Array<ExamTypeBreakdown | SubjectExamBreakdown | ClassExamBreakdown>;
  renderPrimary: (item: ExamTypeBreakdown | SubjectExamBreakdown | ClassExamBreakdown) => string;
  renderMeta?: (item: ExamTypeBreakdown | SubjectExamBreakdown | ClassExamBreakdown) => string | null;
  renderMetric: (item: ExamTypeBreakdown | SubjectExamBreakdown | ClassExamBreakdown) => string;
  itemKey: (item: ExamTypeBreakdown | SubjectExamBreakdown | ClassExamBreakdown) => string;
}) {
  return (
    <div className='rounded-xl border border-border-light bg-surface-elevated p-4'>
      <h3 className='mb-3 text-sm font-semibold text-text-primary'>{title}</h3>
      {items.length === 0 ? (
        <p className='text-sm text-text-secondary'>{emptyText}</p>
      ) : (
        <div className='space-y-3'>
          {items.map((item) => {
            const meta = renderMeta?.(item);
            return (
              <div key={itemKey(item)} className='space-y-1'>
                <div className='flex items-center justify-between gap-3 text-sm'>
                  <div>
                    <p className='font-medium text-text-primary'>{renderPrimary(item)}</p>
                    {meta ? <p className='text-xs text-text-secondary'>{meta}</p> : null}
                  </div>
                  <span className='text-text-secondary'>{renderMetric(item)}</span>
                </div>
                <div className='h-2 overflow-hidden rounded-full bg-surface-tertiary'>
                  <div
                    className='h-full rounded-full bg-info-500'
                    style={{ width: `${Math.max(0, Math.min(100, 'totalExams' in item && item.totalExams > 0 ? item.readinessRate : 0))}%` }}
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

export default function ExamsOverviewReportPage() {
  const t = useTranslations('examsReports');
  const isAr = useLocale().startsWith('ar');
  const [draftFilters, setDraftFilters] = useState<ExamOverviewQueryDto>(createInitialFilters);
  const [filters, setFilters] = useState<ExamOverviewQueryDto>(createInitialFilters);

  const academicYearsQuery = useAllAcademicYears();
  const termsQuery = useAcademicTerms(draftFilters.academicYearId || '');
  const summaryQuery = useExamsOverviewSummary(filters);
  const trendQuery = useExamsOverviewTrend(filters);
  const breakdownQuery = useExamsOverviewBreakdown(filters);

  const summary = summaryQuery.data?.summary;
  const hasNoData = summary && summary.totalExams === 0;

  const kpis = useMemo(() => {
    if (!summary) return [];

    return [
      {
        key: 'totalExams',
        label: t('kpis.totalExams'),
        value: summary.totalExams,
        tone: 'default' as const,
      },
      {
        key: 'readinessRate',
        label: t('kpis.readinessRate'),
        value: formatPercent(summary.readinessRate),
        tone: summary.readinessRate >= (filters.threshold || 80) ? ('success' as const) : ('warning' as const),
      },
      {
        key: 'upcomingExams',
        label: t('kpis.upcomingExams'),
        value: summary.upcomingExams,
        tone: 'info' as const,
      },
      {
        key: 'resultCoverageRate',
        label: t('kpis.resultCoverageRate'),
        value: formatPercent(summary.resultCoverageRate),
        tone: summary.resultCoverageRate > 0 ? ('success' as const) : ('warning' as const),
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

  const examTypeOptions = [
    { value: '', label: t('filters.allTypes') },
    { value: ExamType.CHECK_TEST, label: t('examTypes.CheckTest') },
    { value: ExamType.MID_TERM, label: t('examTypes.MidTerm') },
    { value: ExamType.FINAL, label: t('examTypes.Final') },
    { value: ExamType.QUIZ, label: t('examTypes.Quiz') },
  ];

  const statusOptions = [
    { value: '', label: t('filters.allStatuses') },
    { value: 'UPCOMING', label: t('statuses.UPCOMING') },
    { value: 'COMPLETED', label: t('statuses.COMPLETED') },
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
            documentType='exams-overview-report'
            disabled={!summary}
            content={
              <PrintTable
                headers={[t('trend.title'), t('kpis.totalExams'), t('kpis.upcomingExams'), t('kpis.readinessRate')]}
                align={['start', 'center', 'center', 'center']}
                rows={(trendQuery.data?.trend || []).map((point) => [
                  point.label,
                  String(point.totalExams),
                  String(point.upcomingExams),
                  String(point.readyExams),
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
                headers: [t('trend.title'), t('kpis.totalExams'), t('kpis.upcomingExams'), t('kpis.readinessRate')],
                rows: (trendQuery.data?.trend || []).map((point) => [
                  point.label,
                  point.totalExams,
                  point.upcomingExams,
                  point.readyExams,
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
            label={t('filters.subject')}
            value={draftFilters.subjectId || ''}
            placeholder={t('filters.allSubjects')}
            searchPlaceholder={isAr ? 'ابحث بالاسم أو الكود...' : 'Search by name or code...'}
            minChars={1}
            loadOptions={(search) => searchSubjectOptions(search, isAr)}
            onChange={(value) => setDraftFilters((prev) => ({ ...prev, subjectId: value || undefined }))}
          />

          <Select
            label={t('filters.examType')}
            options={examTypeOptions}
            value={draftFilters.examType || ''}
            onChange={(value) => setDraftFilters((prev) => ({ ...prev, examType: (value || undefined) as ExamOverviewQueryDto['examType'] }))}
          />

          <Select
            label={t('filters.status')}
            options={statusOptions}
            value={draftFilters.status || ''}
            onChange={(value) => setDraftFilters((prev) => ({ ...prev, status: (value || undefined) as ExamOverviewStatus | undefined }))}
          />

          <Select
            label={t('filters.timeGrain')}
            options={timeGrainOptions}
            value={draftFilters.timeGrain || 'day'}
            onChange={(value) => setDraftFilters((prev) => ({ ...prev, timeGrain: value as ExamOverviewQueryDto['timeGrain'] }))}
          />

          <div className='space-y-1.5'>
            <label className='form-label'>{t('filters.threshold')}</label>
            <Input
              type='number'
              min={0}
              max={100}
              value={String(draftFilters.threshold || 80)}
              onChange={(event) =>
                setDraftFilters((prev) => ({
                  ...prev,
                  threshold: Number(event.target.value) || 0,
                }))
              }
            />
          </div>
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
                <p className='text-sm text-text-secondary'>{t('summary.completedExams')}</p>
                <p className='mt-2 text-2xl font-semibold text-text-primary'>{summary.completedExams}</p>
              </div>
              <div className='rounded-xl border border-border-light bg-surface-elevated p-4'>
                <p className='text-sm text-text-secondary'>{t('summary.upcomingExams')}</p>
                <p className='mt-2 text-2xl font-semibold text-info-500'>{summary.upcomingExams}</p>
              </div>
              <div className='rounded-xl border border-border-light bg-surface-elevated p-4'>
                <p className='text-sm text-text-secondary'>{t('summary.missingRoomExams')}</p>
                <p className='mt-2 text-2xl font-semibold text-warning-500'>{summary.missingRoomExams}</p>
              </div>
              <div className='rounded-xl border border-border-light bg-surface-elevated p-4'>
                <p className='text-sm text-text-secondary'>{t('summary.examsWithResults')}</p>
                <p className='mt-2 text-2xl font-semibold text-success-600'>{summary.examsWithResults}</p>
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

        <SectionCard title={t('breakdown.statusTitle')} description={t('breakdown.statusDescription')}>
          {breakdownQuery.isLoading ? (
            <p className='text-sm text-text-secondary'>{t('states.loadingBreakdown')}</p>
          ) : breakdownQuery.error ? (
            <Alert variant='error' title={t('states.errorTitle')} message={t('states.breakdownError')} />
          ) : breakdownQuery.data?.breakdown.byStatus.length ? (
            <div className='space-y-3'>
              {breakdownQuery.data.breakdown.byStatus.map((item) => (
                <div key={item.status} className='rounded-xl border border-border-light bg-surface-elevated p-4'>
                  <div className='flex items-center justify-between gap-3'>
                    <div>
                      <p className='font-medium text-text-primary'>{t(`statuses.${item.status}`)}</p>
                      <p className='text-xs text-text-secondary'>
                        {t('breakdown.examsCount', { count: item.totalExams })}
                      </p>
                    </div>
                    <p className='text-lg font-semibold text-text-primary'>{item.totalExams}</p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className='text-sm text-text-secondary'>{t('states.noBreakdownData')}</p>
          )}
        </SectionCard>
      </div>

      <div className='grid gap-6 xl:grid-cols-3'>
        <BreakdownList
          title={t('breakdown.typeTitle')}
          emptyText={t('states.noBreakdownData')}
          items={breakdownQuery.data?.breakdown.byType || []}
          itemKey={(item) => ('examType' in item ? String(item.examType) : '')}
          renderPrimary={(item) => ('examType' in item ? t(`examTypes.${item.examType}`) : '')}
          renderMeta={(item) =>
            'totalExams' in item ? t('breakdown.examsCount', { count: item.totalExams }) : null
          }
          renderMetric={(item) => ('readinessRate' in item ? formatPercent(item.readinessRate) : '0%')}
        />

        <BreakdownList
          title={t('breakdown.subjectTitle')}
          emptyText={t('states.noBreakdownData')}
          items={(breakdownQuery.data?.breakdown.bySubject || []).slice(0, 6)}
          itemKey={(item) => ('subjectId' in item ? item.subjectId : '')}
          renderPrimary={(item) => ('subjectName' in item ? item.subjectName : '')}
          renderMeta={(item) =>
            'completedExams' in item ? t('breakdown.completedExams', { count: item.completedExams }) : null
          }
          renderMetric={(item) => ('resultCoverageRate' in item ? formatPercent(item.resultCoverageRate) : '0%')}
        />

        <BreakdownList
          title={t('breakdown.classTitle')}
          emptyText={t('states.noBreakdownData')}
          items={(breakdownQuery.data?.breakdown.byClass || []).slice(0, 6)}
          itemKey={(item) => ('classId' in item ? item.classId : '')}
          renderPrimary={(item) => ('className' in item ? item.className : '')}
          renderMeta={(item) =>
            'upcomingExams' in item ? t('breakdown.upcomingExams', { count: item.upcomingExams }) : null
          }
          renderMetric={(item) => ('readinessRate' in item ? formatPercent(item.readinessRate) : '0%')}
        />
      </div>
    </div>
  );
}
