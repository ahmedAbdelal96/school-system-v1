'use client';

/**
 * Shared pieces for the grid timetable editor, day-structure setup
 * and read-only views: prefilled year/term/section pickers, the
 * days × periods grid, print + Excel export, honest state panels.
 */

import { useEffect, useRef, type ReactNode } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { AlertTriangle, CalendarX2, Loader2 } from 'lucide-react';
import { SearchableCombobox } from '@/components/ui/searchable-combobox';
import Button from '@/components/ui/button/Button';
import {
  useAcademicTerms,
  useAcademicYearList,
  useCurrentAcademicYear,
} from '@/lib/api/hooks/use-academic-years';
import { useClassList } from '@/lib/api/hooks/use-classes';
import { localizedName } from '@/features/curriculum/components/YearGradeSelectors';
import {
  WEEK_DAYS,
  type DayOfWeekName,
  type DayStructure,
  type EditorEntry,
} from '@/types/timetable-editor';

export { localizedName };

/**
 * The backend's own Arabic reason for a failed action (conflicts,
 * locked versions, duplicate rooms…), ready to show as-is. Falls
 * back to null so callers use their localized generic message.
 */
export function serverMessage(error: unknown): string | null {
  const data = (
    error as {
      response?: {
        data?: {
          message?: unknown;
          conflicts?: Array<{ message?: unknown }>;
        };
      };
    }
  )?.response?.data;
  const message = data?.message;
  if (typeof message === 'string' && message.trim()) return message;
  if (Array.isArray(message) && typeof message[0] === 'string')
    return message[0];
  const firstConflict = data?.conflicts?.find(
    (c) => typeof c?.message === 'string',
  )?.message;
  return typeof firstConflict === 'string' ? firstConflict : null;
}

/**
 * Every entity choice in the timetable screens is a searchable
 * combobox prefilled with real data — the admin picks, never types
 * a name or code by hand.
 */
export function PickerCombobox({
  label,
  value,
  options,
  placeholder,
  onChange,
  disabled,
}: {
  label: string;
  value: string;
  options: Array<{ value: string; label: string; description?: string }>;
  placeholder: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  const t = useTranslations('timetables');
  return (
    <div className="form-field">
      <span className="form-label">{label}</span>
      <SearchableCombobox
        value={value}
        options={options}
        placeholder={placeholder}
        searchPlaceholder={t('editor.searchPlaceholder')}
        emptyText={t('editor.noResults')}
        onChange={(next) => onChange(next)}
        disabled={disabled}
      />
    </div>
  );
}

export interface ScheduleSelection {
  academicYearId: string;
  termId: string;
  sectionId: string;
}

/**
 * Year + term auto-select the current/active ones (zero clicks to
 * land on real data); the section stays a deliberate choice so a
 * timetable is never edited for the wrong section by accident.
 */
export function YearTermSectionSelectors({
  selection,
  onChange,
  onBeforeChange,
  showSection = true,
}: {
  selection: ScheduleSelection;
  onChange: (next: ScheduleSelection) => void;
  onBeforeChange?: () => boolean;
  showSection?: boolean;
}) {
  const t = useTranslations('timetables');
  const locale = useLocale();
  const yearsQuery = useAcademicYearList({ limit: 100 });
  const currentYearQuery = useCurrentAcademicYear();
  const termsQuery = useAcademicTerms(selection.academicYearId || undefined);
  const classesQuery = useClassList({ limit: 100 } as never);

  const selectionRef = useRef(selection);
  selectionRef.current = selection;

  const years = yearsQuery.data?.data ?? [];
  const terms = (termsQuery.data?.data ?? []) as Array<{
    id: string;
    name: string;
    nameAr?: string | null;
    status?: string | null;
  }>;
  const classes = [...(classesQuery.data?.data ?? [])].sort((a, b) =>
    localizedName(locale, a.name, a.nameAr).localeCompare(
      localizedName(locale, b.name, b.nameAr),
      locale,
    ),
  );

  useEffect(() => {
    if (selection.academicYearId || years.length === 0) return;
    const preferred =
      years.find((y) => y.id === currentYearQuery.data?.id) ??
      years.find((y) => y.status === 'active') ??
      years[0];
    if (preferred)
      onChange({ ...selectionRef.current, academicYearId: preferred.id });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [years.length, currentYearQuery.data?.id, selection.academicYearId]);

  useEffect(() => {
    if (!selection.academicYearId || selection.termId || terms.length === 0)
      return;
    const preferred =
      terms.find((term) => term.status === 'active') ?? terms[0];
    if (preferred) onChange({ ...selectionRef.current, termId: preferred.id });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [terms.length, selection.academicYearId, selection.termId]);

  const guard = (next: ScheduleSelection) => {
    if (onBeforeChange && !onBeforeChange()) return;
    onChange(next);
  };

  return (
    <div className="flex flex-wrap items-end gap-3 print:hidden">
      <div className="w-full sm:w-56">
        <PickerCombobox
          label={t('editor.academicYear')}
          options={years.map((y) => ({
            value: y.id,
            label: localizedName(locale, y.name, y.nameAr),
          }))}
          value={selection.academicYearId}
          onChange={(value) =>
            guard({ academicYearId: value, termId: '', sectionId: selection.sectionId })
          }
          placeholder={t('editor.selectYear')}
          disabled={yearsQuery.isLoading || years.length === 0}
        />
      </div>
      <div className="w-full sm:w-48">
        <PickerCombobox
          label={t('editor.term')}
          options={[
            { value: '', label: t('editor.wholeYear') },
            ...terms.map((term) => ({
              value: term.id,
              label: localizedName(locale, term.name, term.nameAr),
            })),
          ]}
          value={selection.termId}
          onChange={(value) => guard({ ...selection, termId: value })}
          placeholder={t('editor.selectTerm')}
          disabled={!selection.academicYearId || termsQuery.isLoading}
        />
      </div>
      {showSection ? (
        <div className="w-full sm:w-64">
          <PickerCombobox
            label={t('editor.section')}
            options={classes.map((cls) => ({
              value: cls.id,
              label: [
                localizedName(locale, cls.gradeLevels?.name, cls.gradeLevels?.nameAr),
                localizedName(locale, cls.name, cls.nameAr),
              ]
                .filter(Boolean)
                .join(' — '),
            }))}
            value={selection.sectionId}
            onChange={(value) => guard({ ...selection, sectionId: value })}
            placeholder={t('editor.selectSection')}
            disabled={classesQuery.isLoading || classes.length === 0}
          />
        </div>
      ) : null}
      {!yearsQuery.isLoading && years.length === 0 ? (
        <p className="text-sm text-warning-600">{t('editor.noYears')}</p>
      ) : null}
      {showSection && !classesQuery.isLoading && classes.length === 0 ? (
        <p className="text-sm text-warning-600">{t('editor.noSections')}</p>
      ) : null}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Grid
// ---------------------------------------------------------------------------

export const entryKey = (day: DayOfWeekName, periodOrder: number) =>
  `${day}:${periodOrder}`;

export function entriesBySlot(entries: EditorEntry[]): Map<string, EditorEntry> {
  const map = new Map<string, EditorEntry>();
  for (const entry of entries) map.set(entryKey(entry.dayOfWeek, entry.periodOrder), entry);
  return map;
}

/**
 * Days × periods table. `renderCell` decides cell content (editor
 * button vs read-only text); break rows are shaded and never
 * editable. Falls back to deriving days/periods from entries when
 * a view payload carries no day structure.
 */
export function ScheduleGrid({
  dayStructure,
  entries,
  renderCell,
  renderDayHeader,
}: {
  dayStructure: DayStructure | null;
  entries: EditorEntry[];
  renderCell: (day: DayOfWeekName, periodOrder: number, entry?: EditorEntry) => ReactNode;
  renderDayHeader?: (day: DayOfWeekName) => ReactNode;
}) {
  const t = useTranslations('timetables');
  const days: DayOfWeekName[] = dayStructure?.workingDays.length
    ? WEEK_DAYS.filter((d) => dayStructure.workingDays.includes(d))
    : WEEK_DAYS.filter((d) => entries.some((e) => e.dayOfWeek === d));
  const periods = dayStructure?.periods.length
    ? dayStructure.periods
    : [...new Set(entries.map((e) => e.periodOrder))]
        .sort((a, b) => a - b)
        .map((order) => ({
          order,
          startTime: '',
          endTime: '',
          label: null,
          isBreak: false,
        }));
  const bySlot = entriesBySlot(entries);

  if (days.length === 0 || periods.length === 0) {
    return (
      <EmptyPanel
        title={t('views.emptyTitle')}
        description={t('views.emptyDescription')}
      />
    );
  }

  return (
    <div className="overflow-x-auto rounded-2xl border border-border-light bg-white shadow-sm dark:bg-gray-900">
      <table className="w-full min-w-[720px] border-collapse text-sm">
        <thead>
          <tr className="bg-surface-secondary">
            <th className="border-b border-border-light px-3 py-2 text-start font-semibold text-text-secondary">
              {t('grid.period')}
            </th>
            {days.map((day) => (
              <th
                key={day}
                className="border-b border-s border-border-light px-3 py-2 text-start font-semibold text-text-primary"
              >
                <span>{t(`grid.days.${day}`)}</span>
                {renderDayHeader ? renderDayHeader(day) : null}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {periods.map((period) => (
            <tr
              key={period.order}
              className={period.isBreak ? 'bg-amber-50 dark:bg-amber-950/30' : ''}
            >
              <th className="whitespace-nowrap border-b border-border-light px-3 py-2 text-start align-top font-medium text-text-secondary">
                <div>
                  {period.label ||
                    (period.isBreak
                      ? t('dayStructure.break')
                      : `${t('grid.period')} ${period.order}`)}
                </div>
                {period.startTime ? (
                  <div className="text-xs font-normal text-text-muted" dir="ltr">
                    {period.startTime}–{period.endTime}
                  </div>
                ) : null}
              </th>
              {days.map((day) => (
                <td
                  key={day}
                  className="min-w-36 border-b border-s border-border-light p-1.5 align-top"
                >
                  {period.isBreak ? (
                    <span className="block px-2 py-2 text-center text-xs text-amber-700 dark:text-amber-300">
                      {period.label || t('dayStructure.break')}
                    </span>
                  ) : (
                    renderCell(day, period.order, bySlot.get(entryKey(day, period.order)))
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ---------------------------------------------------------------------------
// States
// ---------------------------------------------------------------------------

export function LoadingPanel({ label }: { label: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-border-light bg-white p-16 dark:bg-gray-900">
      <Loader2 className="h-8 w-8 animate-spin text-primary" />
      <p className="text-sm text-text-secondary">{label}</p>
    </div>
  );
}

export function ErrorPanel({
  title,
  onRetry,
  retryLabel,
}: {
  title: string;
  onRetry: () => void;
  retryLabel: string;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-error-300 bg-error-50 p-12 text-center dark:border-error-700 dark:bg-error-950">
      <AlertTriangle className="h-8 w-8 text-error-600" />
      <p className="text-sm font-medium text-error-800 dark:text-error-100">{title}</p>
      <Button variant="outline" onClick={onRetry}>
        {retryLabel}
      </Button>
    </div>
  );
}

export function EmptyPanel({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-border-light bg-surface-secondary p-12 text-center">
      <CalendarX2 className="h-10 w-10 text-text-muted opacity-60" />
      <p className="font-semibold text-text-primary">{title}</p>
      {description ? (
        <p className="max-w-md text-sm text-text-secondary">{description}</p>
      ) : null}
      {children}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Print + Excel (from the screen itself, no fake data)
// ---------------------------------------------------------------------------

/** Print only the marked area; everything else is hidden. */
export function printScheduleArea() {
  window.print();
}

export const printAreaClass = 'schedule-print-area';

/** Global print rules, rendered once by screens that print. */
export function SchedulePrintStyles() {
  return (
    <style>{`
      @media print {
        @page { size: A4 landscape; margin: 10mm; }
        body * { visibility: hidden; }
        .${printAreaClass}, .${printAreaClass} * { visibility: visible; }
        .${printAreaClass} {
          position: absolute; inset-inline-start: 0; top: 0; width: 100%;
          color: #111827; -webkit-print-color-adjust: exact; print-color-adjust: exact;
        }
        .${printAreaClass} table {
          min-width: 0 !important; width: 100%; font-size: 11px;
          border: 1.5px solid #9ca3af; border-collapse: collapse;
        }
        .${printAreaClass} th, .${printAreaClass} td {
          border: 1px solid #d1d5db !important; padding: 4px 6px !important;
        }
        .${printAreaClass} thead th { background: #eef2ff !important; }
        .${printAreaClass} tbody th { background: #f9fafb !important; }
      }
    `}</style>
  );
}

export async function exportScheduleToExcel(params: {
  title: string;
  dayStructure: DayStructure | null;
  entries: EditorEntry[];
  dayLabel: (day: DayOfWeekName) => string;
  periodLabel: (order: number, label?: string | null, isBreak?: boolean) => string;
  cellText: (entry: EditorEntry) => string;
}) {
  const XLSX = await import('xlsx');
  const { dayStructure, entries } = params;
  const days: DayOfWeekName[] = dayStructure?.workingDays.length
    ? WEEK_DAYS.filter((d) => dayStructure.workingDays.includes(d))
    : WEEK_DAYS.filter((d) => entries.some((e) => e.dayOfWeek === d));
  const periods = dayStructure?.periods.length
    ? dayStructure.periods
    : [...new Set(entries.map((e) => e.periodOrder))]
        .sort((a, b) => a - b)
        .map((order) => ({ order, startTime: '', endTime: '', label: null, isBreak: false }));
  const bySlot = entriesBySlot(entries);

  const rows: string[][] = [
    [params.title],
    ['', ...days.map((d) => params.dayLabel(d))],
    ...periods.map((period) => [
      `${params.periodLabel(period.order, period.label, period.isBreak)}${
        period.startTime ? ` (${period.startTime}–${period.endTime})` : ''
      }`,
      ...days.map((day) => {
        if (period.isBreak) return params.periodLabel(period.order, period.label, true);
        const entry = bySlot.get(entryKey(day, period.order));
        return entry ? params.cellText(entry) : '';
      }),
    ]),
  ];

  const sheet = XLSX.utils.aoa_to_sheet(rows);
  sheet['!cols'] = [{ wch: 22 }, ...days.map(() => ({ wch: 24 }))];
  sheet['!merges'] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: Math.max(0, days.length) } },
  ];
  const book = XLSX.utils.book_new();
  book.Workbook = { Views: [{ RTL: true }] };
  XLSX.utils.book_append_sheet(book, sheet, params.title.slice(0, 31) || 'timetable');
  XLSX.writeFile(book, `${params.title.replace(/[\\/:*?"<>|]/g, '-')}.xlsx`);
}
