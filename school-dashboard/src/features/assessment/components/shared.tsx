'use client';

/**
 * Shared building blocks for the assessment screens: prefilled
 * year/term/grade context, searchable class/subject pickers, the
 * loading/empty/error/no-permission states, and Arabic status labels.
 * Every picker is a ready combobox — nobody types a name or a code.
 */
import { useMemo, useState, type ReactNode } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, Inbox, Lock } from 'lucide-react';
import Button from '@/components/ui/button/Button';
import AsyncFilterCombobox from '@/components/form/AsyncFilterCombobox';
import { SearchableCombobox, type ComboboxOption } from '@/components/ui/searchable-combobox';
import {
  fetchAllClasses,
  resolveSubjectLabel,
  searchSubjectOptions,
} from '@/lib/api/entity-lookups';
import {
  useAcademicTerms,
  useAllAcademicYears,
  useCurrentAcademicYear,
} from '@/lib/api/hooks/use-academic-years';
import { useAllGradeLevels } from '@/lib/api/hooks/use-grade-levels';
import { AssessmentApiError } from '@/lib/api/assessment';
import { localizedName } from '@/features/curriculum/components/YearGradeSelectors';

export { localizedName };

export const cardClass =
  'rounded-2xl border border-border-light bg-surface-primary p-4 shadow-theme-sm sm:p-5';
export const inputClass =
  'h-11 w-full rounded-xl border border-border-light bg-surface-primary px-3 text-sm text-text-primary focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20';
export const invalidInputClass =
  'border-error-500 focus:border-error-500 focus:ring-error-500/20';

/** Trim trailing zeros: 85.50 -> "85.5", 90 -> "90", null -> "—". */
export function fmtNumber(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  return String(Math.round(value * 100) / 100);
}

export function fmtPercent(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  return `${fmtNumber(value)}%`;
}

type StatusKind =
  | 'passed'
  | 'secondRound'
  | 'failed'
  | 'incomplete'
  | 'draft'
  | 'submitted'
  | 'approved'
  | 'published'
  | 'locked'
  | 'active'
  | 'finalized'
  | 'open'
  | 'unknown';

export function statusKind(status?: string | null): StatusKind {
  const raw = (status ?? '').trim().toLowerCase().replace(/[\s-]+/g, '_');
  if (!raw) return 'unknown';
  if (['pass', 'passed', 'success', 'promoted'].includes(raw)) return 'passed';
  if (['second_round', 'secondround', 'retake', 'makeup'].includes(raw)) {
    return 'secondRound';
  }
  if (['fail', 'failed', 'repeat', 'retained'].includes(raw)) return 'failed';
  if (['incomplete', 'missing', 'pending_entry'].includes(raw)) return 'incomplete';
  if (raw === 'draft') return 'draft';
  if (['submitted', 'pending_approval', 'pending', 'in_review'].includes(raw)) {
    return 'submitted';
  }
  if (raw === 'approved') return 'approved';
  if (raw === 'published') return 'published';
  if (raw === 'locked') return 'locked';
  if (raw === 'active') return 'active';
  if (['finalized', 'finalised', 'closed', 'completed'].includes(raw)) {
    return 'finalized';
  }
  if (['open', 'in_progress', 'collecting'].includes(raw)) return 'open';
  return 'unknown';
}

const statusBadgeClass: Record<StatusKind, string> = {
  passed: 'bg-success-50 text-success-700',
  secondRound: 'bg-warning-50 text-warning-700',
  failed: 'bg-error-50 text-error-700',
  incomplete: 'bg-surface-tertiary text-text-muted',
  draft: 'bg-surface-tertiary text-text-muted',
  submitted: 'bg-warning-50 text-warning-700',
  approved: 'bg-primary/10 text-primary',
  published: 'bg-success-50 text-success-700',
  locked: 'bg-surface-tertiary text-text-primary',
  active: 'bg-success-50 text-success-700',
  finalized: 'bg-success-50 text-success-700',
  open: 'bg-primary/10 text-primary',
  unknown: 'bg-surface-tertiary text-text-muted',
};

export function StatusBadge({ status }: { status?: string | null }) {
  const t = useTranslations('assessment');
  const kind = statusKind(status);
  // A status already written in Arabic by the server is shown as-is.
  const label =
    kind === 'unknown' && status && /[\u0600-\u06FF]/.test(status)
      ? status
      : t(`common.status${kind[0].toUpperCase()}${kind.slice(1)}` as never);
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${statusBadgeClass[kind]}`}
    >
      {label}
    </span>
  );
}

/** Arabic message for a failed assessment request (missing endpoint etc.). */
export function useAssessmentErrorMessage() {
  const t = useTranslations('assessment');
  return (error: unknown): string => {
    if (error instanceof AssessmentApiError) {
      if (error.kind === 'notAvailable') return t('common.errorNotAvailable');
      if (error.kind === 'forbidden') return t('common.errorForbidden');
      if (error.kind === 'network') return t('common.errorNetwork');
      // Server validation messages are usually already Arabic school language.
      if (error.serverMessage && /[\u0600-\u06FF]/.test(error.serverMessage)) {
        return error.serverMessage;
      }
      return t('common.errorServer');
    }
    return t('common.errorServer');
  };
}

export function LoadingSkeleton({ rows = 5 }: { rows?: number }) {
  const t = useTranslations('assessment');
  return (
    <div className="space-y-2" aria-label={t('common.loading')}>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="h-14 animate-pulse rounded-xl bg-surface-tertiary" />
      ))}
    </div>
  );
}

export function ErrorState({
  error,
  onRetry,
}: {
  error: unknown;
  onRetry?: () => void;
}) {
  const t = useTranslations('assessment');
  const messageOf = useAssessmentErrorMessage();
  const forbidden =
    error instanceof AssessmentApiError && error.kind === 'forbidden';
  return (
    <div
      role="alert"
      className="rounded-2xl border border-error-200 bg-error-50 p-6 text-center"
    >
      {forbidden ? (
        <Lock className="mx-auto mb-2 h-8 w-8 text-error-600" aria-hidden />
      ) : (
        <AlertTriangle className="mx-auto mb-2 h-8 w-8 text-error-600" aria-hidden />
      )}
      <p className="mx-auto mb-4 max-w-lg text-sm text-error-700">
        {messageOf(error)}
      </p>
      {onRetry && !forbidden ? (
        <Button variant="outline" onClick={onRetry}>
          {t('common.retry')}
        </Button>
      ) : null}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-dashed border-border-light bg-surface-primary p-10 text-center">
      <Inbox className="mx-auto mb-3 h-10 w-10 text-primary" aria-hidden />
      <h3 className="mb-1 text-base font-bold text-text-primary">{title}</h3>
      <p className="mx-auto max-w-md text-sm text-text-muted">{description}</p>
      {action ? <div className="mt-4 flex justify-center">{action}</div> : null}
    </div>
  );
}

export interface YearTermGradeContext {
  academicYearId: string;
  termId: string;
  gradeLevelId: string;
  setAcademicYearId: (id: string) => void;
  setTermId: (id: string) => void;
  setGradeLevelId: (id: string) => void;
  years: Array<{ id: string; name?: string; nameAr?: string | null; status?: string | null }>;
  terms: Array<{ id: string; name?: string; nameAr?: string | null; status?: string | null }>;
  grades: Array<{ id: string; name?: string; nameAr?: string | null }>;
  yearLabel: string;
  termLabel: string;
  gradeLabel: string;
  contextLoading: boolean;
  ready: boolean;
}

/**
 * Current year + current term + first grade, prefilled with zero clicks.
 * The term follows the year: changing the year re-picks its current term.
 */
export function useYearTermGrade(withGrade = true): YearTermGradeContext {
  const locale = useLocale();
  // Explicit user picks only; the effective selection derives during render
  // (current year / current term / first grade) so the admin lands on data
  // with zero clicks and no effect-driven state churn.
  const [pickedYearId, setPickedYearId] = useState('');
  const [pickedTerm, setPickedTerm] = useState<{ yearId: string; termId: string }>({
    yearId: '',
    termId: '',
  });
  const [pickedGradeId, setPickedGradeId] = useState('');

  const yearsQuery = useAllAcademicYears();
  const currentYearQuery = useCurrentAcademicYear();
  const gradesQuery = useAllGradeLevels();

  const years = useMemo(() => yearsQuery.data?.data ?? [], [yearsQuery.data]);
  const grades = useMemo(
    () =>
      [...(gradesQuery.data?.data ?? [])].sort(
        (a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0),
      ),
    [gradesQuery.data],
  );

  const academicYearId =
    years.find((y) => y.id === pickedYearId)?.id ??
    years.find((y) => y.id === currentYearQuery.data?.id)?.id ??
    years.find((y) =>
      ['active', 'current'].includes(String(y.status ?? '').toLowerCase()),
    )?.id ??
    years[0]?.id ??
    '';

  const termsQuery = useAcademicTerms(academicYearId || undefined);
  const terms = useMemo(() => {
    const list = (termsQuery.data?.data ?? []) as Array<Record<string, unknown>>;
    return list.map((term) => ({
      id: String(term.id ?? ''),
      name: typeof term.name === 'string' ? term.name : undefined,
      nameAr: typeof term.nameAr === 'string' ? term.nameAr : null,
      status: typeof term.status === 'string' ? term.status : null,
      startDate: typeof term.startDate === 'string' ? term.startDate : undefined,
      endDate: typeof term.endDate === 'string' ? term.endDate : undefined,
    }));
  }, [termsQuery.data]);

  const today = new Date();
  const termId =
    (pickedTerm.yearId === academicYearId
      ? terms.find((term) => term.id === pickedTerm.termId)?.id
      : undefined) ??
    terms.find((term) =>
      ['active', 'current'].includes(String(term.status ?? '').toLowerCase()),
    )?.id ??
    terms.find((term) => {
      if (!term.startDate || !term.endDate) return false;
      return today >= new Date(term.startDate) && today <= new Date(term.endDate);
    })?.id ??
    terms[0]?.id ??
    '';

  const gradeLevelId = withGrade
    ? (grades.find((g) => g.id === pickedGradeId)?.id ?? grades[0]?.id ?? '')
    : pickedGradeId;

  const labelOf = (
    list: Array<{ id: string; name?: string; nameAr?: string | null }>,
    id: string,
  ) => {
    const item = list.find((entry) => entry.id === id);
    return item ? localizedName(locale, item.name, item.nameAr) : '';
  };

  return {
    academicYearId,
    termId,
    gradeLevelId,
    setAcademicYearId: setPickedYearId,
    setTermId: (id: string) => setPickedTerm({ yearId: academicYearId, termId: id }),
    setGradeLevelId: setPickedGradeId,
    years,
    terms,
    grades,
    yearLabel: labelOf(years, academicYearId),
    termLabel: labelOf(terms, termId),
    gradeLabel: labelOf(grades, gradeLevelId),
    contextLoading:
      yearsQuery.isLoading || gradesQuery.isLoading || termsQuery.isLoading,
    ready: Boolean(academicYearId && termId && (!withGrade || gradeLevelId)),
  };
}

function ContextCombobox({
  label,
  value,
  options,
  placeholder,
  searchPlaceholder,
  emptyText,
  disabled,
  onChange,
}: {
  label: string;
  value: string;
  options: ComboboxOption[];
  placeholder: string;
  searchPlaceholder: string;
  emptyText: string;
  disabled?: boolean;
  onChange: (value: string) => void;
}) {
  const t = useTranslations('assessment');
  return (
    <div className="w-full sm:w-60">
      <label className="form-label">{label}</label>
      <SearchableCombobox
        value={value}
        options={options}
        placeholder={placeholder}
        searchPlaceholder={searchPlaceholder}
        emptyText={emptyText}
        loadingText={t('common.loading')}
        disabled={disabled}
        onChange={(next) => onChange(next)}
      />
    </div>
  );
}

export function YearTermGradeSelectors({
  context,
  showGrade = true,
  onBeforeChange,
}: {
  context: YearTermGradeContext;
  showGrade?: boolean;
  /** Return false to veto (e.g. unsaved-changes confirm handled by caller). */
  onBeforeChange?: (next: {
    academicYearId: string;
    termId: string;
    gradeLevelId: string;
  }) => boolean;
}) {
  const t = useTranslations('assessment');
  const locale = useLocale();
  const guard = (next: {
    academicYearId: string;
    termId: string;
    gradeLevelId: string;
  }) => {
    if (onBeforeChange && !onBeforeChange(next)) return;
    if (next.academicYearId !== context.academicYearId) {
      context.setAcademicYearId(next.academicYearId);
    }
    if (next.termId !== context.termId) context.setTermId(next.termId);
    if (next.gradeLevelId !== context.gradeLevelId) {
      context.setGradeLevelId(next.gradeLevelId);
    }
  };
  const current = {
    academicYearId: context.academicYearId,
    termId: context.termId,
    gradeLevelId: context.gradeLevelId,
  };
  return (
    <div>
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
        <ContextCombobox
          label={t('common.academicYear')}
          value={context.academicYearId}
          options={context.years.map((y) => ({
            value: y.id,
            label: localizedName(locale, y.name, y.nameAr),
          }))}
          placeholder={t('common.selectYear')}
          searchPlaceholder={t('common.selectYear')}
          emptyText={t('common.noYears')}
          disabled={context.years.length === 0}
          onChange={(value) => guard({ ...current, academicYearId: value, termId: '' })}
        />
        <ContextCombobox
          label={t('common.term')}
          value={context.termId}
          options={context.terms.map((term) => ({
            value: term.id,
            label: localizedName(locale, term.name, term.nameAr),
          }))}
          placeholder={t('common.selectTerm')}
          searchPlaceholder={t('common.selectTerm')}
          emptyText={t('common.noTerms')}
          disabled={!context.academicYearId || context.terms.length === 0}
          onChange={(value) => guard({ ...current, termId: value })}
        />
        {showGrade ? (
          <ContextCombobox
            label={t('common.gradeLevel')}
            value={context.gradeLevelId}
            options={context.grades.map((g) => ({
              value: g.id,
              label: localizedName(locale, g.name, g.nameAr),
            }))}
            placeholder={t('common.selectGrade')}
            searchPlaceholder={t('common.selectGrade')}
            emptyText={t('common.noGrades')}
            disabled={context.grades.length === 0}
            onChange={(value) => guard({ ...current, gradeLevelId: value })}
          />
        ) : null}
      </div>
      {!context.contextLoading && context.years.length === 0 ? (
        <p className="mt-2 text-sm text-warning-600">{t('common.noYears')}</p>
      ) : null}
      {context.academicYearId && !context.contextLoading && context.terms.length === 0 ? (
        <p className="mt-2 text-sm text-warning-600">{t('common.noTerms')}</p>
      ) : null}
      {showGrade && !context.contextLoading && context.grades.length === 0 ? (
        <p className="mt-2 text-sm text-warning-600">{t('common.noGrades')}</p>
      ) : null}
    </div>
  );
}

export interface ClassOptionInfo {
  id: string;
  label: string;
  gradeLevelId: string;
  gradeLabel: string;
}

/** All classes (structural list) as a searchable combobox with grade shown. */
export function useClassOptions() {
  const locale = useLocale();
  const query = useQuery({
    queryKey: ['assessment', 'all-classes'],
    queryFn: () => fetchAllClasses(),
  });
  const classes: ClassOptionInfo[] = useMemo(
    () =>
      (query.data ?? []).map((item: Record<string, unknown>) => {
        const grade = (item.gradeLevels ?? item.gradeLevel ?? {}) as Record<
          string,
          unknown
        >;
        return {
          id: String(item.id ?? ''),
          label:
            localizedName(
              locale,
              typeof item.name === 'string' ? item.name : undefined,
              typeof item.nameAr === 'string' ? item.nameAr : null,
            ) || String(item.id ?? ''),
          gradeLevelId: String(item.gradeLevelId ?? grade.id ?? ''),
          gradeLabel: localizedName(
            locale,
            typeof grade.name === 'string' ? grade.name : undefined,
            typeof grade.nameAr === 'string' ? grade.nameAr : null,
          ),
        };
      }),
    [query.data, locale],
  );
  return { classes, isLoading: query.isLoading, isError: query.isError, refetch: query.refetch };
}

export function ClassCombobox({
  value,
  onChange,
  classes,
  disabled,
}: {
  value: string;
  onChange: (classId: string, info?: ClassOptionInfo) => void;
  classes: ClassOptionInfo[];
  disabled?: boolean;
}) {
  const t = useTranslations('assessment');
  return (
    <div className="w-full sm:w-64">
      <label className="form-label">{t('common.class')}</label>
      <SearchableCombobox
        value={value}
        options={classes.map((item) => ({
          value: item.id,
          label: item.label,
          description: item.gradeLabel || undefined,
        }))}
        placeholder={t('common.selectClass')}
        searchPlaceholder={t('common.searchClass')}
        emptyText={t('common.noClasses')}
        loadingText={t('common.loading')}
        disabled={disabled || classes.length === 0}
        onChange={(next) =>
          onChange(next, classes.find((item) => item.id === next))
        }
      />
    </div>
  );
}

export function SubjectCombobox({
  value,
  valueLabel,
  onChange,
  disabled,
}: {
  value: string;
  valueLabel?: string;
  onChange: (subjectId: string, label?: string) => void;
  disabled?: boolean;
}) {
  const t = useTranslations('assessment');
  const locale = useLocale();
  const isAr = locale.startsWith('ar');
  return (
    <div className="w-full sm:w-64">
      <AsyncFilterCombobox
        label={t('common.subject')}
        value={value}
        valueLabel={valueLabel}
        placeholder={t('common.selectSubject')}
        searchPlaceholder={t('common.searchSubject')}
        minChars={0}
        allowClear={false}
        disabled={disabled}
        loadOptions={(search) => searchSubjectOptions(search, isAr)}
        resolveLabel={(id) => resolveSubjectLabel(id, isAr)}
        onChange={(next, option) => onChange(next, option?.label)}
      />
    </div>
  );
}
