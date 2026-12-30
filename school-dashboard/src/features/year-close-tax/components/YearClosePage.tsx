'use client';

/**
 * Close the academic year and promote students in one reviewed step.
 *
 * Click budget (default path, everything prefilled): open the screen
 * (current year selected, checks + promotion lists computed, new year
 * name/dates/terms shifted from the current year, copy options on)
 * -> «مراجعة وتأكيد الإغلاق» (1) -> «تنفيذ الإغلاق والترحيل» (2).
 * +1 only when incomplete-data students need the explicit confirm
 * checkbox. Exceptions, target edits and copy toggles are optional
 * detours, never required steps.
 *
 * Honesty rules: blockers disable execution, warnings are shown not
 * hidden, incomplete students are never silently decided, and the
 * result/record shown afterwards is exactly what the server returns.
 */
import { useMemo, useRef, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  AlertTriangle,
  CalendarRange,
  CheckCircle2,
  ClipboardCheck,
  GraduationCap,
  Plus,
  Trash2,
  XCircle,
} from 'lucide-react';
import Button from '@/components/ui/button/Button';
import Input from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { SearchableCombobox } from '@/components/ui/searchable-combobox';
import { Link } from '@/i18n/navigation';
import {
  useAllAcademicYears,
  useCurrentAcademicYear,
  academicYearKeys,
} from '@/lib/api/hooks/use-academic-years';
import { academicTermsApi } from '@/lib/api/academic-terms';
import {
  PROMOTION_LIST_KEYS,
  extractCounts,
  labelledValues,
  yearCloseTaxApi,
  yearCloseTaxErrorStatus,
  yearCloseTaxServerMessage,
  type CloseCopyOptions,
  type CloseException,
  type PromotionListKey,
} from '@/lib/api/year-close-tax';
import {
  EmptyCard,
  ErrorCard,
  Field,
  LabelledRows,
  LoadingCard,
  OverviewStrip,
  cardClass,
  formatNumber,
  humanizeKey,
  shiftDateInput,
} from './shared';

const COPY_KEYS = [
  'curriculum',
  'assignments',
  'timetableDraft',
  'feeStructure',
] as const;

/**
 * Exception decision values the backend accepts; labels reuse the
 * promotion-list names. There is deliberately no "incomplete"
 * decision: an exception must settle the student one way or another.
 */
const DECISION_OPTIONS = [
  { value: 'promote', labelKey: 'promoted' },
  { value: 'secondRound', labelKey: 'secondRound' },
  { value: 'repeat', labelKey: 'repeat' },
  { value: 'graduate', labelKey: 'graduated' },
] as const;

const decisionLabelKey = (decision: string): string =>
  DECISION_OPTIONS.find((option) => option.value === decision)?.labelKey ??
  decision;

interface TermDraft {
  name: string;
  nameAr: string;
  startDate: string;
  endDate: string;
}

interface TargetDraft {
  name: string;
  nameAr: string;
  startDate: string;
  endDate: string;
  terms: TermDraft[];
}

/** "2025/2026" -> "2026/2027"; Arabic-Indic digits keep their shape. */
function nextYearName(name: string): string {
  const toLatin = (s: string) =>
    s.replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
  const arabicIndic = /[٠-٩]/.test(name);
  const bumped = toLatin(name).replace(/\d{4}/g, (year) =>
    String(Number(year) + 1),
  );
  if (bumped === toLatin(name)) return name;
  return arabicIndic
    ? bumped.replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)])
    : bumped;
}

function fixHrefPath(fixHref: string): string {
  if (fixHref === '/admin' || fixHref.startsWith('/admin/')) return fixHref;
  return `/admin${fixHref.startsWith('/') ? fixHref : `/${fixHref}`}`;
}

export default function YearClosePage() {
  const t = useTranslations('academicYears');
  const locale = useLocale();
  const isAr = locale.startsWith('ar');
  const queryClient = useQueryClient();

  const yearsQuery = useAllAcademicYears();
  const currentQuery = useCurrentAcademicYear();
  const years = useMemo(() => yearsQuery.data?.data ?? [], [yearsQuery.data]);

  // Prefilled with the current year until the admin picks another.
  const [pickedYearId, setPickedYearId] = useState('');
  const selectedYearId =
    pickedYearId || currentQuery.data?.id || years[0]?.id || '';

  const selectedYear = years.find((year) => year.id === selectedYearId);

  const checksQuery = useQuery({
    queryKey: ['academic-years', selectedYearId, 'close-checks'],
    queryFn: () => yearCloseTaxApi.getCloseChecks(selectedYearId),
    enabled: Boolean(selectedYearId),
    retry: 1,
  });
  const promotionQuery = useQuery({
    queryKey: ['academic-years', selectedYearId, 'promotion-preview'],
    queryFn: () => yearCloseTaxApi.getPromotionPreview(selectedYearId),
    enabled: Boolean(selectedYearId),
    retry: 1,
  });
  const termsQuery = useQuery({
    queryKey: ['academic-terms', selectedYearId, 'for-close'],
    queryFn: () => academicTermsApi.getByYear(selectedYearId),
    enabled: Boolean(selectedYearId),
    retry: 1,
  });
  const recordQuery = useQuery({
    queryKey: ['academic-years', selectedYearId, 'close-record'],
    queryFn: () => yearCloseTaxApi.getCloseRecord(selectedYearId),
    enabled: Boolean(selectedYearId),
    retry: false,
  });

  const [activeTab, setActiveTab] = useState<PromotionListKey>('promoted');
  const [search, setSearch] = useState('');
  // Keyed by year so switching the year being closed starts clean.
  const [exceptionsState, setExceptionsState] = useState<{
    forYearId: string;
    items: CloseException[];
  }>({ forYearId: '', items: [] });
  const exceptions =
    exceptionsState.forYearId === selectedYearId ? exceptionsState.items : [];
  const setExceptions = (items: CloseException[]) =>
    setExceptionsState({ forYearId: selectedYearId, items });
  const [exceptionDraft, setExceptionDraft] = useState({
    studentId: '',
    decision: '',
    reasonAr: '',
  });
  const exceptionsRef = useRef<HTMLElement>(null);

  const [targetMode, setTargetMode] = useState<'new' | 'existing'>('new');
  const [targetYearId, setTargetYearId] = useState('');
  const [targetDraft, setTargetDraft] = useState<{
    forYearId: string;
    value: TargetDraft;
  } | null>(null);
  const [copy, setCopy] = useState<CloseCopyOptions>({
    curriculum: true,
    assignments: true,
    timetableDraft: true,
    feeStructure: true,
  });
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmIncomplete, setConfirmIncomplete] = useState(false);
  const [resultState, setResultState] = useState<{
    forYearId: string;
    data: unknown;
  } | null>(null);
  const result =
    resultState && resultState.forYearId === selectedYearId
      ? resultState.data
      : null;
  const [formError, setFormError] = useState('');

  // The new year is seeded from the selected one (next name, dates
  // and terms shifted one year); admin edits overlay the seed and
  // are keyed by year, so switching years re-seeds cleanly.
  const seededTarget = useMemo<TargetDraft | null>(() => {
    if (!selectedYear || termsQuery.isLoading) return null;
    const startDate = shiftDateInput(selectedYear.startDate, 1);
    const endDate = shiftDateInput(selectedYear.endDate, 1);
    const terms = (termsQuery.data ?? []).map((term) => ({
      name: term.name,
      nameAr: term.nameAr ?? '',
      startDate: shiftDateInput(term.startDate, 1),
      endDate: shiftDateInput(term.endDate, 1),
    }));
    return {
      name: nextYearName(selectedYear.name),
      nameAr: nextYearName(selectedYear.nameAr || selectedYear.name),
      startDate,
      endDate,
      // No terms on the current year: one editable full-year term so
      // the admin is not forced to build the structure by hand.
      terms:
        terms.length > 0
          ? terms
          : [{ name: 'Term 1', nameAr: 'الترم الأول', startDate, endDate }],
    };
  }, [selectedYear, termsQuery.isLoading, termsQuery.data]);
  const target =
    targetDraft && targetDraft.forYearId === selectedYearId
      ? targetDraft.value
      : seededTarget;
  const setTarget = (value: TargetDraft) =>
    setTargetDraft({ forYearId: selectedYearId, value });

  const checks = checksQuery.data?.checks ?? [];
  const okCount = checks.filter((c) => c.status === 'ok').length;
  const warnCount = checks.filter((c) => c.status === 'warn').length;
  const blockCount = checks.filter((c) => c.status === 'block').length;
  const canClose = checksQuery.data?.canClose ?? false;
  const promotion = promotionQuery.data;
  const incompleteCount = promotion?.counts.incomplete ?? 0;

  const allStudents = useMemo(() => {
    if (!promotion) return [];
    return PROMOTION_LIST_KEYS.flatMap((key) =>
      promotion.lists[key].map((student) => ({ ...student, listKey: key })),
    );
  }, [promotion]);

  const visibleStudents = useMemo(() => {
    const list = promotion?.lists[activeTab] ?? [];
    const query = search.trim().toLowerCase();
    const filtered = query
      ? list.filter((student) =>
          `${student.nameAr} ${student.className} ${student.gradeLevelName}`
            .toLowerCase()
            .includes(query),
        )
      : list;
    return { rows: filtered.slice(0, 100), total: filtered.length };
  }, [promotion, activeTab, search]);

  const yearLabel = (year: (typeof years)[number]) =>
    (isAr ? year.nameAr || year.name : year.name || year.nameAr) || year.name;

  const targetError = (): string | null => {
    if (targetMode === 'existing') {
      return targetYearId ? null : t('close.target.needExisting');
    }
    if (!target) return t('close.target.needName');
    if (!target.name.trim() && !target.nameAr.trim())
      return t('close.target.needName');
    if (!target.startDate || !target.endDate || target.endDate <= target.startDate)
      return t('close.target.invalidDates');
    const badTerm = target.terms.some(
      (term) =>
        !term.startDate ||
        !term.endDate ||
        term.endDate <= term.startDate ||
        term.startDate < target.startDate ||
        term.endDate > target.endDate,
    );
    return badTerm ? t('close.target.invalidTerms') : null;
  };

  const closeMutation = useMutation({
    mutationFn: () =>
      yearCloseTaxApi.closeYear(selectedYearId, {
        ...(targetMode === 'existing'
          ? { targetYearId }
          : {
              targetYear: {
                name: target?.name.trim() ?? '',
                nameAr: target?.nameAr.trim() ?? '',
                startDate: target?.startDate ?? '',
                endDate: target?.endDate ?? '',
                terms: (target?.terms ?? []).map((term) => ({
                  name: term.name.trim(),
                  nameAr: term.nameAr.trim(),
                  startDate: term.startDate,
                  endDate: term.endDate,
                })),
              },
            }),
        exceptions,
        copy,
        confirmIncomplete: incompleteCount > 0 ? confirmIncomplete : undefined,
      }),
    onSuccess: async (data) => {
      setResultState({ forYearId: selectedYearId, data });
      setConfirmOpen(false);
      toast.success(t('close.result.success'));
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: academicYearKeys.all }),
        queryClient.invalidateQueries({
          queryKey: ['academic-years', selectedYearId],
        }),
      ]);
    },
    onError: (error) =>
      toast.error(yearCloseTaxServerMessage(error) ?? t('close.confirm.failed')),
  });

  const openConfirm = () => {
    const error = targetError();
    setFormError(error ?? '');
    if (!error) setConfirmOpen(true);
  };

  const addException = () => {
    if (
      !exceptionDraft.studentId ||
      !exceptionDraft.decision ||
      !exceptionDraft.reasonAr.trim()
    ) {
      toast.error(t('close.exceptions.needStudentDecisionReason'));
      return;
    }
    if (exceptions.some((e) => e.studentId === exceptionDraft.studentId)) {
      toast.error(t('close.exceptions.duplicate'));
      return;
    }
    setExceptions([
      ...exceptions,
      { ...exceptionDraft, reasonAr: exceptionDraft.reasonAr.trim() },
    ]);
    setExceptionDraft({ studentId: '', decision: '', reasonAr: '' });
  };

  const studentName = (studentId: string) =>
    allStudents.find((s) => s.studentId === studentId)?.nameAr ?? studentId;

  const recordRows = useMemo(
    () => (recordQuery.data ? labelledValues(recordQuery.data) : []),
    [recordQuery.data],
  );
  const resultRows = useMemo(
    () => (result ? extractCounts(result) : []),
    [result],
  );
  const recordLabel = (key: string) => {
    const last = key.split('.').pop() ?? key;
    return t.has(`close.result.labels.${last}` as never)
      ? t(`close.result.labels.${last}` as never)
      : humanizeKey(key);
  };

  if (yearsQuery.isLoading || currentQuery.isLoading) {
    return <LoadingCard label={t('close.loading')} />;
  }
  if (yearsQuery.isError) {
    return (
      <ErrorCard
        title={t('close.loadError')}
        body={yearCloseTaxServerMessage(yearsQuery.error) ?? t('close.loadError')}
        retryLabel={t('close.retry')}
        onRetry={() => void yearsQuery.refetch()}
        forbidden={yearCloseTaxErrorStatus(yearsQuery.error) === 403}
      />
    );
  }
  if (years.length === 0) {
    return (
      <EmptyCard
        title={t('close.noYearTitle')}
        body={t('close.noYearBody')}
        action={
          <Link
            href="/admin/academic-years/new"
            className="inline-flex min-h-11 items-center rounded-xl bg-primary px-4 text-sm font-medium text-white"
          >
            {t('new')}
          </Link>
        }
      />
    );
  }

  const checksForbidden = yearCloseTaxErrorStatus(checksQuery.error) === 403;

  return (
    <div className="space-y-5">
      {/* Year picker, prefilled with the current year */}
      <section className={cardClass}>
        <div className="grid gap-4 md:grid-cols-[minmax(0,420px)_1fr] md:items-end">
          <Field label={t('close.yearLabel')}>
            <SearchableCombobox
              value={selectedYearId}
              options={years.map((year) => ({
                value: year.id,
                label: yearLabel(year),
                description:
                  year.id === currentQuery.data?.id
                    ? t('close.currentYear')
                    : year.status && t.has(`status.${year.status}` as never)
                      ? t(`status.${year.status}` as never)
                      : undefined,
              }))}
              placeholder={t('close.yearPlaceholder')}
              searchPlaceholder={t('close.yearSearch')}
              emptyText={t('close.yearEmpty')}
              onChange={(value) => {
                if (!value) return;
                setPickedYearId(value);
                setConfirmIncomplete(false);
                setFormError('');
                setSearch('');
              }}
            />
          </Field>
          <p className="text-sm text-text-secondary">{t('close.description')}</p>
        </div>
      </section>

      {result ? (
        <section
          className="rounded-2xl border border-success-300 bg-success-50 p-4 dark:border-success-700 dark:bg-success-950 sm:p-5"
          role="status"
        >
          <div className="flex items-start gap-3">
            <CheckCircle2
              className="mt-0.5 h-6 w-6 shrink-0 text-success-700 dark:text-success-300"
              aria-hidden
            />
            <div className="min-w-0 flex-1">
              <h2 className="text-lg font-bold text-success-900 dark:text-success-50">
                {t('close.result.title')}
              </h2>
              <p className="mt-1 text-sm text-success-800 dark:text-success-100">
                {t('close.result.success')}
              </p>
              {resultRows.length > 0 ? (
                <div className="mt-3 rounded-xl bg-surface-primary p-3">
                  <LabelledRows
                    rows={resultRows}
                    labelFor={recordLabel}
                    countLabel={(count) => formatNumber(locale, count)}
                  />
                </div>
              ) : null}
              <div className="mt-4 flex flex-wrap gap-2">
                <Link
                  href="/admin/academic-years"
                  className="inline-flex min-h-11 items-center rounded-xl border border-border-light bg-surface-primary px-4 text-sm font-medium text-text-primary"
                >
                  {t('close.result.viewYears')}
                </Link>
              </div>
            </div>
          </div>
        </section>
      ) : null}

      {checksQuery.isLoading || promotionQuery.isLoading ? (
        <LoadingCard label={t('close.loading')} />
      ) : checksQuery.isError ? (
        <ErrorCard
          title={checksForbidden ? t('close.forbiddenTitle') : t('close.loadError')}
          body={
            checksForbidden
              ? t('close.forbiddenBody')
              : (yearCloseTaxServerMessage(checksQuery.error) ?? t('close.loadError'))
          }
          retryLabel={t('close.retry')}
          onRetry={() => {
            void checksQuery.refetch();
            void promotionQuery.refetch();
          }}
          forbidden={checksForbidden}
        />
      ) : (
        <>
          <OverviewStrip
            items={[
              {
                label: t('close.overview.checksOk'),
                value: formatNumber(locale, okCount),
                tone: 'ok',
              },
              {
                label: t('close.overview.checksWarn'),
                value: formatNumber(locale, warnCount),
                tone: warnCount > 0 ? 'warn' : undefined,
              },
              {
                label: t('close.overview.checksBlock'),
                value: formatNumber(locale, blockCount),
                tone: blockCount > 0 ? 'block' : undefined,
              },
              {
                label: t('close.overview.studentsTotal'),
                value: formatNumber(locale, promotion?.total ?? 0),
              },
            ]}
          />

          {/* Automatic checks */}
          <section className={cardClass}>
            <div className="mb-4 flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <ClipboardCheck className="h-5 w-5" aria-hidden />
              </span>
              <div>
                <h2 className="text-lg font-bold text-text-primary">
                  {t('close.checks.title')}
                </h2>
                <p className="text-sm text-text-secondary">
                  {t('close.checks.subtitle')}
                </p>
              </div>
              <span
                className={`ms-auto shrink-0 rounded-full px-3 py-1 text-xs font-bold ${
                  canClose && blockCount === 0
                    ? 'bg-success-100 text-success-800 dark:bg-success-900 dark:text-success-100'
                    : 'bg-error-100 text-error-800 dark:bg-error-900 dark:text-error-100'
                }`}
              >
                {canClose && blockCount === 0
                  ? t('close.overview.canClose')
                  : t('close.overview.cannotClose')}
              </span>
            </div>
            {checks.length === 0 ? (
              <p className="text-sm text-text-secondary">{t('close.checks.empty')}</p>
            ) : (
              <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                {checks.map((check) => (
                  <li
                    key={check.key || check.labelAr}
                    className={`rounded-xl border p-4 ${
                      check.status === 'ok'
                        ? 'border-success-200 bg-success-50 dark:border-success-800 dark:bg-success-950'
                        : check.status === 'warn'
                          ? 'border-warning-300 bg-warning-50 dark:border-warning-700 dark:bg-warning-950'
                          : 'border-error-300 bg-error-50 dark:border-error-700 dark:bg-error-950'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      {check.status === 'ok' ? (
                        <CheckCircle2 className="h-5 w-5 shrink-0 text-success-700 dark:text-success-300" aria-hidden />
                      ) : check.status === 'warn' ? (
                        <AlertTriangle className="h-5 w-5 shrink-0 text-warning-700 dark:text-warning-300" aria-hidden />
                      ) : (
                        <XCircle className="h-5 w-5 shrink-0 text-error-700 dark:text-error-300" aria-hidden />
                      )}
                      <p className="font-bold text-text-primary">{check.labelAr}</p>
                      <span className="ms-auto shrink-0 text-xs font-bold text-text-secondary">
                        {t(
                          `close.checks.status${check.status === 'ok' ? 'Ok' : check.status === 'warn' ? 'Warn' : 'Block'}` as never,
                        )}
                        {check.count != null
                          ? ` · ${t('close.checks.count', { count: formatNumber(locale, check.count) })}`
                          : ''}
                      </span>
                    </div>
                    {check.detailAr ? (
                      <p className="mt-2 text-sm text-text-secondary">{check.detailAr}</p>
                    ) : null}
                    {check.fixHref && check.status !== 'ok' ? (
                      <Link
                        href={fixHrefPath(check.fixHref)}
                        className="mt-3 inline-flex min-h-11 items-center rounded-lg border border-border-light bg-surface-primary px-3 text-sm font-medium text-primary"
                      >
                        {t('close.checks.fix')}
                      </Link>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Promotion lists */}
          <section className={cardClass}>
            <div className="mb-4 flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <GraduationCap className="h-5 w-5" aria-hidden />
              </span>
              <div>
                <h2 className="text-lg font-bold text-text-primary">
                  {t('close.promotion.title')}
                </h2>
                <p className="text-sm text-text-secondary">
                  {t('close.promotion.subtitle')}
                </p>
              </div>
            </div>
            {promotionQuery.isError ? (
              <ErrorCard
                title={t('close.promotion.loadError')}
                body={
                  yearCloseTaxServerMessage(promotionQuery.error) ??
                  t('close.promotion.loadError')
                }
                retryLabel={t('close.retry')}
                onRetry={() => void promotionQuery.refetch()}
                forbidden={yearCloseTaxErrorStatus(promotionQuery.error) === 403}
              />
            ) : (
              <>
                <div
                  className="flex flex-wrap gap-2"
                  role="tablist"
                  aria-label={t('close.promotion.title')}
                >
                  {PROMOTION_LIST_KEYS.map((key) => (
                    <button
                      key={key}
                      type="button"
                      role="tab"
                      aria-selected={activeTab === key}
                      onClick={() => setActiveTab(key)}
                      className={`min-h-11 rounded-xl border px-3 text-sm font-medium transition-colors ${
                        activeTab === key
                          ? 'border-primary bg-primary text-white'
                          : 'border-border-light bg-surface-primary text-text-primary hover:bg-surface-tertiary'
                      }`}
                    >
                      {t(`close.promotion.tabs.${key}` as never)}{' '}
                      <span className="tabular-nums">
                        ({formatNumber(locale, promotion?.counts[key] ?? 0)})
                      </span>
                    </button>
                  ))}
                </div>
                <div className="mt-3 max-w-md">
                  <Input
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder={t('close.promotion.searchPlaceholder')}
                    aria-label={t('close.promotion.searchPlaceholder')}
                  />
                </div>
                {visibleStudents.total === 0 ? (
                  <p className="mt-4 text-sm text-text-secondary">
                    {search.trim()
                      ? t('close.promotion.emptySearch')
                      : t('close.promotion.empty')}
                  </p>
                ) : (
                  <>
                    <div className="mt-4 overflow-x-auto">
                      <table className="w-full min-w-[640px] text-sm">
                        <thead>
                          <tr className="border-b border-border-light text-start text-text-secondary">
                            <th className="px-2 py-2 text-start font-semibold">{t('close.promotion.columns.student')}</th>
                            <th className="px-2 py-2 text-start font-semibold">{t('close.promotion.columns.grade')}</th>
                            <th className="px-2 py-2 text-start font-semibold">{t('close.promotion.columns.class')}</th>
                            <th className="px-2 py-2 text-start font-semibold">{t('close.promotion.columns.percentage')}</th>
                            <th className="px-2 py-2 text-start font-semibold">{t('close.promotion.columns.reason')}</th>
                            <th className="px-2 py-2" />
                          </tr>
                        </thead>
                        <tbody>
                          {visibleStudents.rows.map((student) => (
                            <tr
                              key={student.studentId}
                              className="border-b border-border-light last:border-0"
                            >
                              <td className="px-2 py-2 font-medium text-text-primary">{student.nameAr}</td>
                              <td className="px-2 py-2 text-text-secondary">{student.gradeLevelName || '—'}</td>
                              <td className="px-2 py-2 text-text-secondary">{student.className || '—'}</td>
                              <td className="px-2 py-2 tabular-nums text-text-primary">
                                {student.percentage != null
                                  ? `${formatNumber(locale, student.percentage)}٪`
                                  : '—'}
                              </td>
                              <td className="px-2 py-2 text-text-secondary">
                                {student.reasonAr || student.status || '—'}
                              </td>
                              <td className="px-2 py-2 text-end">
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => {
                                    setExceptionDraft((draft) => ({
                                      ...draft,
                                      studentId: student.studentId,
                                    }));
                                    exceptionsRef.current?.scrollIntoView({
                                      behavior: 'smooth',
                                      block: 'center',
                                    });
                                  }}
                                >
                                  {t('close.promotion.exceptionAction')}
                                </Button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <p className="mt-2 text-xs text-text-muted">
                      {t('close.promotion.showing', {
                        shown: formatNumber(locale, visibleStudents.rows.length),
                        total: formatNumber(locale, visibleStudents.total),
                      })}
                    </p>
                  </>
                )}
              </>
            )}
          </section>

          {/* Exceptions */}
          <section className={cardClass} ref={exceptionsRef}>
            <h2 className="text-lg font-bold text-text-primary">
              {t('close.exceptions.title')}
            </h2>
            <p className="mt-1 text-sm text-text-secondary">
              {t('close.exceptions.subtitle')}
            </p>
            <div className="mt-4 grid gap-3 lg:grid-cols-[1fr_220px_1fr_auto] lg:items-end">
              <Field label={t('close.exceptions.student')}>
                <SearchableCombobox
                  value={exceptionDraft.studentId}
                  options={allStudents.map((student) => ({
                    value: student.studentId,
                    label: student.nameAr,
                    description: [
                      student.gradeLevelName,
                      student.className,
                      t(`close.promotion.tabs.${student.listKey}` as never),
                    ]
                      .filter(Boolean)
                      .join(' · '),
                  }))}
                  placeholder={t('close.exceptions.studentPlaceholder')}
                  searchPlaceholder={t('close.exceptions.studentSearch')}
                  emptyText={t('close.exceptions.studentEmpty')}
                  onChange={(value) =>
                    setExceptionDraft((draft) => ({ ...draft, studentId: value }))
                  }
                />
              </Field>
              <Field label={t('close.exceptions.decision')}>
                <SearchableCombobox
                  value={exceptionDraft.decision}
                  options={DECISION_OPTIONS.map((option) => ({
                    value: option.value,
                    label: t(`close.promotion.tabs.${option.labelKey}` as never),
                  }))}
                  placeholder={t('close.exceptions.decisionPlaceholder')}
                  searchPlaceholder={t('close.exceptions.decisionPlaceholder')}
                  emptyText={t('close.exceptions.decisionPlaceholder')}
                  onChange={(value) =>
                    setExceptionDraft((draft) => ({ ...draft, decision: value }))
                  }
                />
              </Field>
              <Field label={t('close.exceptions.reason')}>
                <Input
                  value={exceptionDraft.reasonAr}
                  onChange={(event) =>
                    setExceptionDraft((draft) => ({
                      ...draft,
                      reasonAr: event.target.value,
                    }))
                  }
                  placeholder={t('close.exceptions.reasonPlaceholder')}
                />
              </Field>
              <Button onClick={addException} startIcon={<Plus className="h-4 w-4" />}>
                {t('close.exceptions.add')}
              </Button>
            </div>
            {exceptions.length === 0 ? (
              <p className="mt-4 text-sm text-text-secondary">
                {t('close.exceptions.empty')}
              </p>
            ) : (
              <ul className="mt-4 divide-y divide-border-light">
                {exceptions.map((exception) => (
                  <li
                    key={exception.studentId}
                    className="flex flex-wrap items-center gap-2 py-2.5 text-sm"
                  >
                    <span className="font-semibold text-text-primary">
                      {studentName(exception.studentId)}
                    </span>
                    <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-bold text-primary">
                      {t(
                        `close.promotion.tabs.${decisionLabelKey(exception.decision)}` as never,
                      )}
                    </span>
                    <span className="text-text-secondary">{exception.reasonAr}</span>
                    <button
                      type="button"
                      aria-label={t('close.exceptions.remove')}
                      className="ms-auto flex min-h-11 min-w-11 items-center justify-center rounded-lg text-error-600 hover:bg-error-50 dark:hover:bg-error-950"
                      onClick={() =>
                        setExceptions(
                          exceptions.filter(
                            (e) => e.studentId !== exception.studentId,
                          ),
                        )
                      }
                    >
                      <Trash2 className="h-4 w-4" aria-hidden />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Target year + copy options */}
          <div className="grid gap-5 xl:grid-cols-2">
            <section className={cardClass}>
              <div className="mb-4 flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <CalendarRange className="h-5 w-5" aria-hidden />
                </span>
                <div>
                  <h2 className="text-lg font-bold text-text-primary">
                    {t('close.target.title')}
                  </h2>
                  <p className="text-sm text-text-secondary">
                    {t('close.target.subtitle')}
                  </p>
                </div>
              </div>
              <div className="mb-4 flex flex-wrap gap-2" role="radiogroup" aria-label={t('close.target.title')}>
                {(['new', 'existing'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    role="radio"
                    aria-checked={targetMode === mode}
                    onClick={() => setTargetMode(mode)}
                    className={`min-h-11 rounded-xl border px-3 text-sm font-medium ${
                      targetMode === mode
                        ? 'border-primary bg-primary text-white'
                        : 'border-border-light bg-surface-primary text-text-primary hover:bg-surface-tertiary'
                    }`}
                  >
                    {t(mode === 'new' ? 'close.target.modeNew' : 'close.target.modeExisting')}
                  </button>
                ))}
              </div>
              {targetMode === 'existing' ? (
                <Field label={t('close.target.existingYear')}>
                  <SearchableCombobox
                    value={targetYearId}
                    options={years
                      .filter((year) => year.id !== selectedYearId)
                      .map((year) => ({ value: year.id, label: yearLabel(year) }))}
                    placeholder={t('close.target.existingPlaceholder')}
                    searchPlaceholder={t('close.target.existingSearch')}
                    emptyText={t('close.target.existingEmpty')}
                    onChange={setTargetYearId}
                  />
                </Field>
              ) : target ? (
                <div className="space-y-4">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field label={t('close.target.nameAr')}>
                      <Input
                        value={target.nameAr}
                        onChange={(e) => setTarget({ ...target, nameAr: e.target.value })}
                      />
                    </Field>
                    <Field label={t('close.target.name')}>
                      <Input
                        value={target.name}
                        onChange={(e) => setTarget({ ...target, name: e.target.value })}
                        dir="ltr"
                      />
                    </Field>
                    <Field label={t('close.target.startDate')}>
                      <Input
                        type="date"
                        value={target.startDate}
                        onChange={(e) => setTarget({ ...target, startDate: e.target.value })}
                      />
                    </Field>
                    <Field label={t('close.target.endDate')}>
                      <Input
                        type="date"
                        value={target.endDate}
                        onChange={(e) => setTarget({ ...target, endDate: e.target.value })}
                      />
                    </Field>
                  </div>
                  <div>
                    <div className="mb-2 flex items-center justify-between">
                      <h3 className="text-sm font-bold text-text-primary">
                        {t('close.target.termsTitle')}
                      </h3>
                      <Button
                        size="sm"
                        variant="outline"
                        startIcon={<Plus className="h-4 w-4" />}
                        onClick={() =>
                          setTarget({
                            ...target,
                            terms: [
                              ...target.terms,
                              {
                                name: `Term ${target.terms.length + 1}`,
                                nameAr: '',
                                startDate: target.startDate,
                                endDate: target.endDate,
                              },
                            ],
                          })
                        }
                      >
                        {t('close.target.addTerm')}
                      </Button>
                    </div>
                    <div className="space-y-3">
                      {target.terms.map((term, index) => (
                        <div
                          key={index}
                          className="grid gap-2 rounded-xl border border-border-light p-3 sm:grid-cols-2"
                        >
                          <Field label={t('close.target.termNameAr')}>
                            <Input
                              value={term.nameAr}
                              onChange={(e) =>
                                setTarget({
                                  ...target,
                                  terms: target.terms.map((item, i) =>
                                    i === index ? { ...item, nameAr: e.target.value } : item,
                                  ),
                                })
                              }
                            />
                          </Field>
                          <Field label={t('close.target.termName')}>
                            <Input
                              value={term.name}
                              dir="ltr"
                              onChange={(e) =>
                                setTarget({
                                  ...target,
                                  terms: target.terms.map((item, i) =>
                                    i === index ? { ...item, name: e.target.value } : item,
                                  ),
                                })
                              }
                            />
                          </Field>
                          <Field label={t('close.target.termStart')}>
                            <Input
                              type="date"
                              value={term.startDate}
                              onChange={(e) =>
                                setTarget({
                                  ...target,
                                  terms: target.terms.map((item, i) =>
                                    i === index ? { ...item, startDate: e.target.value } : item,
                                  ),
                                })
                              }
                            />
                          </Field>
                          <div className="flex items-end gap-2">
                            <div className="flex-1">
                              <Field label={t('close.target.termEnd')}>
                                <Input
                                  type="date"
                                  value={term.endDate}
                                  onChange={(e) =>
                                    setTarget({
                                      ...target,
                                      terms: target.terms.map((item, i) =>
                                        i === index ? { ...item, endDate: e.target.value } : item,
                                      ),
                                    })
                                  }
                                />
                              </Field>
                            </div>
                            <button
                              type="button"
                              aria-label={t('close.target.removeTerm')}
                              className="flex min-h-11 min-w-11 items-center justify-center rounded-lg text-error-600 hover:bg-error-50 dark:hover:bg-error-950"
                              onClick={() =>
                                setTarget({
                                  ...target,
                                  terms: target.terms.filter((_, i) => i !== index),
                                })
                              }
                            >
                              <Trash2 className="h-4 w-4" aria-hidden />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <LoadingCard label={t('close.loading')} />
              )}
            </section>

            <section className={cardClass}>
              <h2 className="text-lg font-bold text-text-primary">
                {t('close.copy.title')}
              </h2>
              <p className="mt-1 text-sm text-text-secondary">
                {t('close.copy.subtitle')}
              </p>
              <div className="mt-4 space-y-2">
                {COPY_KEYS.map((key) => (
                  <label
                    key={key}
                    className="flex min-h-11 cursor-pointer items-start gap-3 rounded-xl border border-border-light p-3 hover:bg-surface-tertiary"
                  >
                    <input
                      type="checkbox"
                      className="mt-1 h-5 w-5 shrink-0 accent-primary"
                      checked={copy[key]}
                      onChange={(e) => setCopy({ ...copy, [key]: e.target.checked })}
                    />
                    <span>
                      <span className="block text-sm font-semibold text-text-primary">
                        {t(`close.copy.${key}` as never)}
                      </span>
                      <span className="block text-xs text-text-muted">
                        {t(`close.copy.${key}Hint` as never)}
                      </span>
                    </span>
                  </label>
                ))}
              </div>
              <h3 className="mt-5 text-sm font-bold text-text-primary">
                {t('close.copy.previewTitle')}
              </h3>
              <ul className="mt-2 divide-y divide-border-light text-sm">
                {COPY_KEYS.map((key) => (
                  <li key={key} className="flex items-center justify-between py-2">
                    <span className="text-text-secondary">
                      {t(`close.copy.${key}` as never)}
                    </span>
                    <span
                      className={`font-semibold ${copy[key] ? 'text-success-700 dark:text-success-300' : 'text-text-muted'}`}
                    >
                      {copy[key] ? t('close.copy.willCopy') : t('close.copy.willNotCopy')}
                    </span>
                  </li>
                ))}
              </ul>
              {formError ? (
                <p className="mt-4 rounded-xl border border-error-300 bg-error-50 p-3 text-sm text-error-800 dark:border-error-700 dark:bg-error-950 dark:text-error-100" role="alert">
                  {formError}
                </p>
              ) : null}
              <Button
                className="mt-5 w-full"
                size="lg"
                disabled={!canClose || blockCount > 0 || promotionQuery.isError}
                onClick={openConfirm}
              >
                {t('close.confirm.reviewButton')}
              </Button>
              {blockCount > 0 || !canClose ? (
                <p className="mt-2 text-center text-xs text-error-700 dark:text-error-300">
                  {t('close.confirm.blockedNote')}
                </p>
              ) : warnCount > 0 ? (
                <p className="mt-2 text-center text-xs text-warning-700 dark:text-warning-300">
                  {t('close.confirm.warnNote')}
                </p>
              ) : null}
            </section>
          </div>

          {/* Close record */}
          <section className={cardClass}>
            <h2 className="text-lg font-bold text-text-primary">
              {t('close.result.recordTitle')}
            </h2>
            {recordQuery.isLoading ? (
              <p className="mt-2 text-sm text-text-secondary">
                {t('close.result.recordLoading')}
              </p>
            ) : recordRows.length > 0 ? (
              <div className="mt-2">
                <LabelledRows
                  rows={recordRows}
                  labelFor={recordLabel}
                  countLabel={(count) => formatNumber(locale, count)}
                />
              </div>
            ) : (
              <p className="mt-2 text-sm text-text-secondary">
                {t('close.result.recordEmpty')}
              </p>
            )}
          </section>
        </>
      )}

      {/* Final confirmation with computed summary */}
      <Modal
        isOpen={confirmOpen}
        onClose={() => !closeMutation.isPending && setConfirmOpen(false)}
        className="max-w-2xl p-6"
        title={t('close.confirm.title')}
        description={t('close.confirm.subtitle')}
      >
        <div className="space-y-4">
          <dl className="divide-y divide-border-light text-sm">
            <div className="flex justify-between py-2">
              <dt className="text-text-secondary">{t('close.confirm.fromYear')}</dt>
              <dd className="font-semibold text-text-primary">
                {selectedYear ? yearLabel(selectedYear) : '—'}
              </dd>
            </div>
            <div className="flex justify-between py-2">
              <dt className="text-text-secondary">{t('close.confirm.toYear')}</dt>
              <dd className="font-semibold text-text-primary">
                {targetMode === 'existing'
                  ? (years.find((y) => y.id === targetYearId)
                      ? yearLabel(years.find((y) => y.id === targetYearId)!)
                      : '—')
                  : (isAr ? target?.nameAr || target?.name : target?.name || target?.nameAr) || '—'}
              </dd>
            </div>
            {PROMOTION_LIST_KEYS.map((key) => (
              <div key={key} className="flex justify-between py-2">
                <dt className="text-text-secondary">
                  {t(`close.promotion.tabs.${key}` as never)}
                </dt>
                <dd className="font-semibold tabular-nums text-text-primary">
                  {formatNumber(locale, promotion?.counts[key] ?? 0)}
                </dd>
              </div>
            ))}
            <div className="flex justify-between py-2">
              <dt className="text-text-secondary">{t('close.overview.exceptions')}</dt>
              <dd className="font-semibold tabular-nums text-text-primary">
                {formatNumber(locale, exceptions.length)}
              </dd>
            </div>
          </dl>
          <p className="text-sm text-text-secondary">
            {COPY_KEYS.some((key) => copy[key])
              ? t('close.confirm.copySummary', {
                  items: COPY_KEYS.filter((key) => copy[key])
                    .map((key) => t(`close.copy.${key}` as never))
                    .join('، '),
                })
              : t('close.confirm.copyNone')}
          </p>
          {warnCount > 0 ? (
            <p className="rounded-xl border border-warning-300 bg-warning-50 p-3 text-sm text-warning-800 dark:border-warning-700 dark:bg-warning-950 dark:text-warning-100">
              {t('close.confirm.warnNote')}
            </p>
          ) : null}
          {incompleteCount > 0 ? (
            <div className="rounded-xl border border-error-300 bg-error-50 p-3 dark:border-error-700 dark:bg-error-950">
              <p className="text-sm font-semibold text-error-800 dark:text-error-100">
                {t('close.confirm.incompleteWarning', {
                  count: formatNumber(locale, incompleteCount),
                })}
              </p>
              <label className="mt-2 flex min-h-11 cursor-pointer items-start gap-3 text-sm text-error-800 dark:text-error-100">
                <input
                  type="checkbox"
                  className="mt-0.5 h-5 w-5 shrink-0 accent-primary"
                  checked={confirmIncomplete}
                  onChange={(e) => setConfirmIncomplete(e.target.checked)}
                />
                <span>{t('close.confirm.confirmIncomplete')}</span>
              </label>
            </div>
          ) : null}
          <div className="flex flex-wrap justify-end gap-2">
            <Button
              variant="outline"
              disabled={closeMutation.isPending}
              onClick={() => setConfirmOpen(false)}
            >
              {t('close.confirm.cancel')}
            </Button>
            <Button
              variant="destructive"
              isLoading={closeMutation.isPending}
              disabled={incompleteCount > 0 && !confirmIncomplete}
              onClick={() => closeMutation.mutate()}
            >
              {closeMutation.isPending
                ? t('close.confirm.submitting')
                : t('close.confirm.submit')}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
