'use client';

/**
 * Class results overview: server-calculated pass / second-round / fail /
 * incomplete / average cards, a students table with total, percent, band,
 * rank, status and failed/missing subjects, then bulk approve and publish
 * in two clicks with a missing-entry warning before approval.
 */
import { useMemo, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  AlertTriangle,
  CheckCheck,
  ChevronDown,
  Search,
  Send,
  Users,
} from 'lucide-react';
import Button from '@/components/ui/button/Button';
import { Modal } from '@/components/ui/modal';
import { ConfirmModal } from '@/components/common/ConfirmModal';
import { assessmentApi } from '@/lib/api/assessment';
import { ExcelButton, PrintButton, PrintTable } from '@/features/printing';
import {
  cardClass,
  ClassCombobox,
  EmptyState,
  ErrorState,
  fmtNumber,
  fmtPercent,
  LoadingSkeleton,
  localizedName,
  StatusBadge,
  statusKind,
  useAssessmentErrorMessage,
  useClassOptions,
  useYearTermGrade,
  YearTermGradeSelectors,
} from './shared';

const FILTERS = ['all', 'passed', 'secondRound', 'failed', 'incomplete'] as const;
type ResultFilter = (typeof FILTERS)[number];

export default function ResultsOverview() {
  const t = useTranslations('assessment');
  const locale = useLocale();
  const queryClient = useQueryClient();
  const errorMessage = useAssessmentErrorMessage();
  const context = useYearTermGrade(false);
  const { classes, isLoading: classesLoading } = useClassOptions();

  const [pickedClassId, setClassId] = useState('');
  const classId = pickedClassId || classes[0]?.id || '';
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<ResultFilter>('all');
  const [expandedId, setExpandedId] = useState('');
  const [missingConfirm, setMissingConfirm] = useState(false);
  const [publishConfirm, setPublishConfirm] = useState(false);

  const resultsContext = {
    classId,
    academicYearId: context.academicYearId,
    termId: context.termId,
  };
  const ready = Boolean(classId && context.academicYearId && context.termId);
  const resultsQuery = useQuery({
    queryKey: ['assessment', 'results', resultsContext],
    queryFn: () => assessmentApi.getResults(resultsContext),
    enabled: ready,
  });
  const results = resultsQuery.data;

  const refresh = () =>
    queryClient.invalidateQueries({ queryKey: ['assessment', 'results'] });

  const approveMutation = useMutation({
    mutationFn: () => assessmentApi.approve(resultsContext),
    onSuccess: async () => {
      setMissingConfirm(false);
      toast.success(t('results.approveSuccess'));
      await refresh();
    },
    onError: (error) => toast.error(errorMessage(error) || t('results.actionError')),
  });
  const publishMutation = useMutation({
    mutationFn: () => assessmentApi.publish(resultsContext),
    onSuccess: async () => {
      setPublishConfirm(false);
      toast.success(t('results.publishSuccess'));
      await refresh();
    },
    onError: (error) => toast.error(errorMessage(error) || t('results.actionError')),
  });

  const handleApprove = () => {
    if ((results?.missing.length ?? 0) > 0) {
      setMissingConfirm(true);
      return;
    }
    approveMutation.mutate();
  };

  const students = useMemo(() => {
    const all = results?.students ?? [];
    const query = search.trim().toLowerCase();
    return all.filter((student) => {
      if (filter !== 'all' && statusKind(student.status) !== filter) return false;
      if (!query) return true;
      return (
        student.name.toLowerCase().includes(query) ||
        (student.code ?? '').toLowerCase().includes(query)
      );
    });
  }, [results, search, filter]);

  const summary = results?.summary;
  const cards = summary
    ? [
        {
          key: 'students',
          label: t('results.studentsCount'),
          value: fmtNumber(summary.studentsCount),
          className: 'bg-primary/10 text-primary',
        },
        {
          key: 'pass',
          label: t('results.passCount'),
          value: fmtNumber(summary.passCount),
          className: 'bg-success-50 text-success-700',
        },
        {
          key: 'second',
          label: t('results.secondRoundCount'),
          value: fmtNumber(summary.secondRoundCount),
          className: 'bg-warning-50 text-warning-700',
        },
        {
          key: 'fail',
          label: t('results.failCount'),
          value: fmtNumber(summary.failCount),
          className: 'bg-error-50 text-error-700',
        },
        {
          key: 'incomplete',
          label: t('results.incompleteCount'),
          value: fmtNumber(summary.incompleteCount),
          className: 'bg-surface-tertiary text-text-primary',
        },
        {
          key: 'average',
          label: t('results.averagePercent'),
          value: fmtPercent(summary.averagePercent),
          className: 'bg-primary/10 text-primary',
        },
      ]
    : [];

  const classLabel = classes.find((item) => item.id === classId)?.label ?? '';
  const contextLine = [context.yearLabel, context.termLabel, classLabel]
    .filter(Boolean)
    .join(' • ');
  const statusText = (status: string) => {
    const kind = statusKind(status);
    return kind === 'unknown' && status && /[\u0600-\u06FF]/.test(status)
      ? status
      : t(`common.status${kind[0].toUpperCase()}${kind.slice(1)}` as never);
  };
  const printHeaders = [
    t('results.student'),
    t('results.total'),
    t('results.percent'),
    t('results.band'),
    t('results.rank'),
    t('results.status'),
    t('results.failedSubjects'),
    t('results.missingSubjects'),
  ];
  const printRows = students.map((student) => [
    student.code ? `${student.name} (${student.code})` : student.name,
    student.total === null
      ? t('results.none')
      : t('common.outOf', {
          total: fmtNumber(student.total),
          max: fmtNumber(student.maxTotal),
        }),
    fmtPercent(student.percent),
    student.band ?? t('results.none'),
    student.rank === null ? t('results.none') : fmtNumber(student.rank),
    statusText(student.status),
    student.failedSubjects.length > 0
      ? student.failedSubjects.join('، ')
      : t('results.none'),
    student.subjects
      .filter((subject) => subject.missingComponents.length > 0)
      .map((subject) => localizedName(locale, subject.name, subject.nameAr))
      .join('، ') || t('results.none'),
  ]);
  const printOverview = summary
    ? [
        { label: t('results.studentsCount'), value: fmtNumber(summary.studentsCount) },
        { label: t('results.passCount'), value: fmtNumber(summary.passCount) },
        { label: t('results.secondRoundCount'), value: fmtNumber(summary.secondRoundCount) },
        { label: t('results.failCount'), value: fmtNumber(summary.failCount) },
        { label: t('results.averagePercent'), value: fmtPercent(summary.averagePercent) },
      ]
    : [];

  return (
    <div className="space-y-5">
      <div className={cardClass}>
        <div className="flex flex-col gap-3 lg:flex-row lg:flex-wrap lg:items-end">
          <YearTermGradeSelectors context={context} showGrade={false} />
          <ClassCombobox
            value={classId}
            classes={classes}
            disabled={classesLoading}
            onChange={(value) => setClassId(value)}
          />
          <div className="flex flex-col gap-2 lg:ms-auto">
            <div className="flex flex-wrap gap-2">
              <Button
                onClick={handleApprove}
                disabled={!ready || !results || approveMutation.isPending}
                isLoading={approveMutation.isPending}
                startIcon={<CheckCheck className="h-4 w-4" aria-hidden />}
              >
                {t('results.approve')}
              </Button>
              <Button
                variant="outline"
                onClick={() => setPublishConfirm(true)}
                disabled={!ready || !results || publishMutation.isPending}
                isLoading={publishMutation.isPending}
                startIcon={<Send className="h-4 w-4" aria-hidden />}
              >
                {t('results.publish')}
              </Button>
              <PrintButton
                title={t('results.title')}
                contextLines={[contextLine]}
                overview={printOverview}
                documentType="class-results"
                referenceId={classId || undefined}
                defaultOrientation="landscape"
                disabled={!ready || students.length === 0}
                content={
                  <PrintTable
                    headers={printHeaders}
                    rows={printRows}
                    align={['start', 'center', 'center', 'center', 'center', 'center', 'start', 'start']}
                    fontSize={12}
                  />
                }
              />
              <ExcelButton
                filename={`${t('results.title')}-${classLabel}`}
                disabled={!ready || students.length === 0}
                sheets={() => [
                  {
                    name: t('results.title'),
                    title: t('results.title'),
                    contextLines: [contextLine],
                    headers: printHeaders,
                    rows: printRows,
                  },
                ]}
              />
            </div>
            <p className="text-xs text-text-muted">{t('results.approvePublishHint')}</p>
          </div>
        </div>
      </div>

      {!ready ? (
        <EmptyState
          title={t('results.title')}
          description={t('common.chooseClassContext')}
        />
      ) : resultsQuery.isError ? (
        <ErrorState error={resultsQuery.error} onRetry={() => void resultsQuery.refetch()} />
      ) : resultsQuery.isLoading || !results ? (
        <LoadingSkeleton />
      ) : results.students.length === 0 ? (
        <EmptyState
          title={t('results.emptyTitle')}
          description={t('results.emptyDescription')}
        />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
            {cards.map((card) => (
              <div key={card.key} className={cardClass}>
                <p
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${card.className}`}
                >
                  <Users className="h-3.5 w-3.5" aria-hidden />
                  {card.label}
                </p>
                <p className="mt-2 text-2xl font-bold text-text-primary">{card.value}</p>
              </div>
            ))}
          </div>

          <div className={cardClass}>
            <div className="mb-3 flex flex-col gap-3 lg:flex-row lg:items-center">
              <div className="relative w-full max-w-md">
                <Search
                  className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted"
                  aria-hidden
                />
                <input
                  className="h-11 w-full rounded-xl border border-border-light bg-surface-primary ps-9 pe-3 text-sm text-text-primary focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                  placeholder={t('results.searchStudent')}
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                />
              </div>
              <div className="flex flex-wrap gap-2" role="tablist" aria-label={t('results.status')}>
                {FILTERS.map((item) => (
                  <button
                    key={item}
                    type="button"
                    role="tab"
                    aria-selected={filter === item}
                    onClick={() => setFilter(item)}
                    className={`inline-flex h-11 items-center rounded-xl border px-4 text-sm font-semibold transition-colors ${
                      filter === item
                        ? 'border-primary bg-primary/10 text-primary'
                        : 'border-border-light bg-surface-primary text-text-primary hover:bg-surface-tertiary'
                    }`}
                  >
                    {item === 'all'
                      ? t('results.filterAll')
                      : t(`common.status${item[0].toUpperCase()}${item.slice(1)}` as never)}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] text-sm">
                <thead>
                  <tr className="border-b border-border-light bg-surface-tertiary text-text-muted">
                    <th className="px-4 py-3 text-start font-semibold">{t('results.student')}</th>
                    <th className="px-3 py-3 text-center font-semibold">{t('results.total')}</th>
                    <th className="px-3 py-3 text-center font-semibold">{t('results.percent')}</th>
                    <th className="px-3 py-3 text-center font-semibold">{t('results.band')}</th>
                    <th className="px-3 py-3 text-center font-semibold">{t('results.rank')}</th>
                    <th className="px-3 py-3 text-center font-semibold">{t('results.status')}</th>
                    <th className="px-3 py-3 text-start font-semibold">{t('results.failedSubjects')}</th>
                    <th className="px-3 py-3 text-start font-semibold">{t('results.missingSubjects')}</th>
                    <th className="px-3 py-3" aria-label={t('results.subjectsDetail')} />
                  </tr>
                </thead>
                <tbody>
                  {students.map((student) => {
                    const missingSubjects = student.subjects
                      .filter((subject) => subject.missingComponents.length > 0)
                      .map((subject) =>
                        localizedName(locale, subject.name, subject.nameAr),
                      );
                    const expanded = expandedId === student.studentId;
                    return [
                      <tr key={student.studentId} className="border-b border-border-light/60">
                        <td className="px-4 py-3">
                          <span className="block font-medium text-text-primary">
                            {student.name}
                          </span>
                          {student.code ? (
                            <span className="block text-xs text-text-muted">
                              {student.code}
                            </span>
                          ) : null}
                        </td>
                        <td className="px-3 py-3 text-center font-semibold text-text-primary">
                          {student.total === null
                            ? t('results.none')
                            : t('common.outOf', {
                                total: fmtNumber(student.total),
                                max: fmtNumber(student.maxTotal),
                              })}
                        </td>
                        <td className="px-3 py-3 text-center font-bold text-text-primary">
                          {fmtPercent(student.percent)}
                        </td>
                        <td className="px-3 py-3 text-center text-text-primary">
                          {student.band ?? t('results.none')}
                        </td>
                        <td className="px-3 py-3 text-center text-text-primary">
                          {student.rank === null ? t('results.none') : fmtNumber(student.rank)}
                        </td>
                        <td className="px-3 py-3 text-center">
                          <StatusBadge status={student.status} />
                        </td>
                        <td className="px-3 py-3 text-error-700">
                          {student.failedSubjects.length > 0
                            ? student.failedSubjects.join('، ')
                            : t('results.none')}
                        </td>
                        <td className="px-3 py-3 text-warning-700">
                          {missingSubjects.length > 0
                            ? missingSubjects.join('، ')
                            : t('results.none')}
                        </td>
                        <td className="px-3 py-3 text-center">
                          <button
                            type="button"
                            aria-label={t('results.subjectsDetail')}
                            aria-expanded={expanded}
                            className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-text-muted transition-colors hover:bg-surface-tertiary hover:text-text-primary"
                            onClick={() =>
                              setExpandedId(expanded ? '' : student.studentId)
                            }
                          >
                            <ChevronDown
                              className={`h-5 w-5 transition-transform ${expanded ? 'rotate-180' : ''}`}
                              aria-hidden
                            />
                          </button>
                        </td>
                      </tr>,
                      expanded ? (
                        <tr key={`${student.studentId}-detail`} className="border-b border-border-light/60 bg-surface-tertiary/50">
                          <td colSpan={9} className="px-4 py-3">
                            <p className="mb-2 text-xs font-bold text-text-muted">
                              {t('results.subjectsDetail')}
                            </p>
                            <div className="flex flex-wrap gap-2">
                              {student.subjects.map((subject) => (
                                <span
                                  key={subject.subjectId}
                                  className={`rounded-xl px-3 py-2 text-xs font-semibold ${
                                    subject.passed === false
                                      ? 'bg-error-50 text-error-700'
                                      : subject.missingComponents.length > 0
                                        ? 'bg-warning-50 text-warning-700'
                                        : 'bg-surface-primary text-text-primary'
                                  }`}
                                >
                                  {localizedName(locale, subject.name, subject.nameAr)}:{' '}
                                  {subject.total === null
                                    ? t('results.none')
                                    : `${fmtNumber(subject.total)} / ${fmtNumber(subject.maxTotal)}`}{' '}
                                  ({fmtPercent(subject.percent)})
                                  {subject.band ? ` • ${subject.band}` : ''}
                                  {!subject.countsInTotal
                                    ? ` • ${t('results.outsideTotal')}`
                                    : ''}
                                  {subject.missingComponents.length > 0
                                    ? ` • ${subject.missingComponents.join('، ')}`
                                    : ''}
                                </span>
                              ))}
                            </div>
                          </td>
                        </tr>
                      ) : null,
                    ];
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* Missing-entry warning before approval */}
      <Modal
        isOpen={missingConfirm}
        onClose={() => setMissingConfirm(false)}
        className="max-w-lg p-6"
      >
        <div>
          <h3 className="mb-2 flex items-center gap-2 text-lg font-bold text-text-primary">
            <AlertTriangle className="h-5 w-5 text-warning-600" aria-hidden />
            {t('results.missingTitle')}
          </h3>
          <p className="mb-3 text-sm text-text-muted">
            {t('results.missingMessage', { count: results?.missing.length ?? 0 })}
          </p>
          <ul className="mb-5 max-h-64 list-inside list-disc space-y-1 overflow-auto text-sm text-text-primary">
            {(results?.missing ?? []).slice(0, 30).map((item, index) => (
              <li key={index}>
                {t('results.missingItem', {
                  student: item.studentName,
                  subject: item.subjectName,
                  component: item.componentName,
                })}
              </li>
            ))}
            {(results?.missing.length ?? 0) > 30 ? (
              <li>
                {t('results.missingMore', {
                  count: (results?.missing.length ?? 0) - 30,
                })}
              </li>
            ) : null}
          </ul>
          <div className="flex flex-wrap justify-end gap-3">
            <Button variant="outline" onClick={() => setMissingConfirm(false)}>
              {t('results.back')}
            </Button>
            <Button
              isLoading={approveMutation.isPending}
              onClick={() => approveMutation.mutate()}
            >
              {t('results.approveAnyway')}
            </Button>
          </div>
        </div>
      </Modal>

      <ConfirmModal
        isOpen={publishConfirm}
        onClose={() => setPublishConfirm(false)}
        onConfirm={() => publishMutation.mutate()}
        title={t('results.publishConfirmTitle')}
        message={t('results.publishConfirmMessage')}
        confirmText={t('results.publish')}
        cancelText={t('common.cancel')}
        isLoading={publishMutation.isPending}
        variant="warning"
      />
    </div>
  );
}
