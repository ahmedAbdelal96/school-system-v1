'use client';

/**
 * Government-style outputs: pick a configurable template, the
 * year/term/grade/class context is prefilled, columns can be
 * enabled/renamed and saved per template, the preview shows the
 * real rows plus an explicit missing-data list with fix hints, and
 * export is CSV (full) or Excel (previewed rows). The disclaimer is
 * part of the screen: adjustable templates are a preparation tool,
 * not an officially accredited format.
 */
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { useMutation, useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  AlertTriangle,
  Download,
  FileSpreadsheet,
  Info,
  Landmark,
  Loader2,
  Lock,
  Save,
} from 'lucide-react';
import Button from '@/components/ui/button/Button';
import Input from '@/components/ui/input';
import { SearchableCombobox } from '@/components/ui/searchable-combobox';
import { ConfirmModal } from '@/components/common/ConfirmModal';
import {
  GovExportBlockedError,
  printingApi,
  printingErrorStatus,
  printingServerMessage,
  type GovColumn,
  type GovContext,
  type GovMissingItem,
} from '@/lib/api/printing';
import {
  localizedName,
  useClassOptions,
  useYearTermGrade,
} from '@/features/assessment/components/shared';
import { exportSheetsToExcel } from '../excel';

const cardClass =
  'rounded-2xl border border-border-light bg-surface-primary p-4 shadow-theme-sm sm:p-5';

function Picker({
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
  const t = useTranslations('printing');
  return (
    <div className="w-full sm:w-60">
      <span className="form-label">{label}</span>
      <SearchableCombobox
        value={value}
        options={options}
        placeholder={placeholder}
        searchPlaceholder={t('common.search')}
        emptyText={t('common.noResults')}
        loadingText={t('common.loading')}
        onChange={(next) => onChange(next)}
        disabled={disabled}
      />
    </div>
  );
}

function cellText(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'boolean') return value ? '✓' : '';
  return String(value);
}

export default function GovOutputsPage() {
  const t = useTranslations('printing');
  const locale = useLocale();
  const isAr = locale.startsWith('ar');
  // Year/term prefill to the current ones; grade stays "all" until
  // picked, so the sheet is not silently narrowed to the first grade.
  const context = useYearTermGrade(false);
  const { classes, isLoading: classesLoading } = useClassOptions();

  const [templateKey, setTemplateKey] = useState('');
  const [classId, setClassId] = useState('');
  const [columnsDraft, setColumnsDraft] = useState<GovColumn[] | null>(null);
  const [blockedMissing, setBlockedMissing] = useState<GovMissingItem[] | null>(null);
  const [exporting, setExporting] = useState(false);
  const [exportingExcel, setExportingExcel] = useState(false);

  const templatesQuery = useQuery({
    queryKey: ['printing', 'gov', 'templates'],
    queryFn: () => printingApi.listGovTemplates(),
    retry: 1,
  });
  const templates = useMemo(() => templatesQuery.data ?? [], [templatesQuery.data]);
  const template =
    templates.find((item) => item.key === templateKey) ?? templates[0] ?? null;
  const effectiveTemplateKey = template?.key ?? '';

  // Column draft follows the selected template's saved setup.
  useEffect(() => {
    setColumnsDraft(template ? template.columns : null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [effectiveTemplateKey]);

  const govContext: GovContext = {
    template: effectiveTemplateKey,
    academicYearId: context.academicYearId || undefined,
    termId: context.termId || undefined,
    classId: classId || undefined,
    gradeLevelId: context.gradeLevelId || undefined,
  };

  const previewQuery = useQuery({
    queryKey: ['printing', 'gov', 'preview', govContext],
    queryFn: () => printingApi.previewGov(govContext),
    enabled: Boolean(effectiveTemplateKey && context.academicYearId),
    retry: 1,
  });
  const preview = previewQuery.data;

  // If the template list carried no columns, the preview's columns
  // become the editable setup.
  useEffect(() => {
    if (columnsDraft !== null && columnsDraft.length === 0 && preview?.columns.length) {
      setColumnsDraft(preview.columns);
    }
  }, [columnsDraft, preview]);

  const columnsDirty = useMemo(() => {
    if (!template || !columnsDraft) return false;
    const saved = template.columns.length > 0 ? template.columns : (preview?.columns ?? []);
    return JSON.stringify(columnsDraft) !== JSON.stringify(saved);
  }, [template, columnsDraft, preview]);

  const saveColumnsMutation = useMutation({
    mutationFn: () =>
      printingApi.updateGovColumns(effectiveTemplateKey, columnsDraft ?? []),
    onSuccess: async (saved) => {
      setColumnsDraft(saved);
      toast.success(t('gov.columnsSaved'));
      await templatesQuery.refetch();
      await previewQuery.refetch();
    },
    onError: (error) =>
      toast.error(printingServerMessage(error) ?? t('gov.columnsSaveError')),
  });

  const downloadCsv = async (confirmMissing: boolean) => {
    setExporting(true);
    try {
      const { blob, filename } = await printingApi.exportGov({
        ...govContext,
        confirmMissing,
      });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = filename;
      anchor.click();
      URL.revokeObjectURL(url);
      setBlockedMissing(null);
      toast.success(t('gov.exportSuccess'));
    } catch (error) {
      if (error instanceof GovExportBlockedError) {
        setBlockedMissing(error.missing);
      } else {
        toast.error(printingServerMessage(error) ?? t('gov.exportError'));
      }
    } finally {
      setExporting(false);
    }
  };

  const enabledColumns = (preview?.columns ?? []).filter((col) => col.enabled);
  const templateLabel = template
    ? localizedName(locale, template.name, template.nameAr) || template.key
    : '';
  const classLabel = classes.find((item) => item.id === classId)?.label ?? '';

  const exportExcel = async () => {
    if (!preview) return;
    setExportingExcel(true);
    try {
      await exportSheetsToExcel(
        `${templateLabel}-${new Date().toISOString().slice(0, 10)}`,
        [
          {
            name: templateLabel,
            title: templateLabel,
            contextLines: [
              [context.yearLabel, context.termLabel, context.gradeLabel, classLabel]
                .filter(Boolean)
                .join(' • '),
            ],
            headers: enabledColumns.map((col) => col.label),
            rows: preview.rows.map((row) =>
              enabledColumns.map((col) => cellText(row[col.key])),
            ),
          },
        ],
        isAr,
      );
      toast.success(t('common.exported'));
    } catch {
      toast.error(t('common.exportError'));
    } finally {
      setExportingExcel(false);
    }
  };

  if (templatesQuery.isLoading) {
    return (
      <div className={`${cardClass} flex flex-col items-center gap-3 p-16`}>
        <Loader2 className="h-8 w-8 animate-spin text-primary" aria-hidden />
        <p className="text-sm text-text-secondary">{t('common.loading')}</p>
      </div>
    );
  }

  if (templatesQuery.isError) {
    const forbidden = printingErrorStatus(templatesQuery.error) === 403;
    return (
      <div className={`${cardClass} flex flex-col items-center gap-3 p-12 text-center`}>
        {forbidden ? (
          <Lock className="h-10 w-10 text-text-muted" aria-hidden />
        ) : (
          <AlertTriangle className="h-10 w-10 text-error-600" aria-hidden />
        )}
        <p className="text-base font-bold text-text-primary">
          {forbidden ? t('common.forbiddenTitle') : t('common.loadErrorTitle')}
        </p>
        <p className="max-w-md text-sm text-text-secondary">
          {forbidden
            ? t('common.forbiddenBody')
            : (printingServerMessage(templatesQuery.error) ?? t('common.loadErrorBody'))}
        </p>
        {!forbidden ? (
          <Button variant="outline" onClick={() => void templatesQuery.refetch()}>
            {t('common.retry')}
          </Button>
        ) : null}
      </div>
    );
  }

  const missing = blockedMissing ?? preview?.missing ?? [];
  const missingCount = blockedMissing
    ? blockedMissing.length
    : (preview?.missingCount ?? 0);

  return (
    <div className="space-y-5">
      <p className="flex items-start gap-2 rounded-2xl border border-warning-300 bg-warning-50 p-4 text-sm font-medium text-warning-800 dark:border-warning-700 dark:bg-warning-950 dark:text-warning-100">
        <Info className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
        {t('gov.disclaimer')}
      </p>

      {templates.length === 0 ? (
        <div className={`${cardClass} flex flex-col items-center gap-3 p-12 text-center`}>
          <Landmark className="h-10 w-10 text-text-muted" aria-hidden />
          <p className="text-base font-bold text-text-primary">{t('gov.noTemplates')}</p>
          <p className="max-w-md text-sm text-text-secondary">{t('gov.noTemplatesHint')}</p>
        </div>
      ) : (
        <>
          {/* Template + prefilled context */}
          <section className={cardClass}>
            <div className="flex flex-wrap items-end gap-3">
              <Picker
                label={t('gov.template')}
                value={effectiveTemplateKey}
                options={templates.map((item) => ({
                  value: item.key,
                  label: localizedName(locale, item.name, item.nameAr) || item.key,
                  description:
                    (isAr ? item.descriptionAr || item.description : item.description) ||
                    undefined,
                }))}
                placeholder={t('gov.selectTemplate')}
                onChange={setTemplateKey}
              />
              <Picker
                label={t('gov.academicYear')}
                value={context.academicYearId}
                options={context.years.map((year) => ({
                  value: year.id,
                  label: localizedName(locale, year.name, year.nameAr),
                }))}
                placeholder={t('gov.academicYear')}
                onChange={context.setAcademicYearId}
                disabled={context.contextLoading}
              />
              <Picker
                label={t('gov.term')}
                value={context.termId}
                options={context.terms.map((term) => ({
                  value: term.id,
                  label: localizedName(locale, term.name, term.nameAr),
                }))}
                placeholder={t('gov.term')}
                onChange={context.setTermId}
                disabled={context.contextLoading}
              />
              <Picker
                label={t('gov.gradeLevel')}
                value={context.gradeLevelId}
                options={[
                  { value: '', label: t('gov.allGrades') },
                  ...context.grades.map((grade) => ({
                    value: grade.id,
                    label: localizedName(locale, grade.name, grade.nameAr),
                  })),
                ]}
                placeholder={t('gov.allGrades')}
                onChange={context.setGradeLevelId}
                disabled={context.contextLoading}
              />
              <Picker
                label={t('gov.class')}
                value={classId}
                options={[
                  { value: '', label: t('gov.allClasses') },
                  ...classes.map((item) => ({
                    value: item.id,
                    label: item.label,
                    description: item.gradeLabel || undefined,
                  })),
                ]}
                placeholder={t('gov.allClasses')}
                onChange={setClassId}
                disabled={classesLoading}
              />
              <div className="ms-auto flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  disabled={!preview || preview.rows.length === 0 || exportingExcel}
                  isLoading={exportingExcel}
                  onClick={() => void exportExcel()}
                  startIcon={
                    exportingExcel ? undefined : (
                      <FileSpreadsheet className="h-4 w-4" aria-hidden />
                    )
                  }
                >
                  {t('common.exportExcel')}
                </Button>
                <Button
                  disabled={!preview || preview.total === 0 || exporting}
                  isLoading={exporting}
                  onClick={() => void downloadCsv(false)}
                  startIcon={
                    exporting ? undefined : <Download className="h-4 w-4" aria-hidden />
                  }
                >
                  {t('common.exportCsv')}
                </Button>
              </div>
            </div>
            {template && (template.descriptionAr || template.description) ? (
              <p className="mt-3 text-sm text-text-secondary">
                {isAr
                  ? template.descriptionAr || template.description
                  : template.description || template.descriptionAr}
              </p>
            ) : null}
          </section>

          {/* Column setup */}
          <section className={cardClass}>
            <div className="mb-1 flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-base font-extrabold text-text-primary">
                {t('gov.columnsTitle')}
              </h2>
              <Button
                size="sm"
                variant="outline"
                disabled={!columnsDirty || saveColumnsMutation.isPending}
                isLoading={saveColumnsMutation.isPending}
                onClick={() => saveColumnsMutation.mutate()}
                startIcon={
                  saveColumnsMutation.isPending ? undefined : (
                    <Save className="h-4 w-4" aria-hidden />
                  )
                }
              >
                {t('gov.saveColumns')}
              </Button>
            </div>
            <p className="mb-4 text-sm text-text-secondary">{t('gov.columnsHint')}</p>
            {columnsDirty ? (
              <p className="mb-3 rounded-xl border border-warning-300 bg-warning-50 p-3 text-sm font-medium text-warning-800 dark:border-warning-700 dark:bg-warning-950 dark:text-warning-100">
                {t('gov.columnsDirty')}
              </p>
            ) : null}
            {(columnsDraft ?? []).length === 0 ? (
              <p className="text-sm text-text-secondary">{t('gov.pickTemplateFirst')}</p>
            ) : (
              <div className="grid gap-2.5 md:grid-cols-2 xl:grid-cols-3">
                {(columnsDraft ?? []).map((column, index) => (
                  <div
                    key={column.key}
                    className="flex items-center gap-2.5 rounded-xl border border-border-light bg-surface-secondary p-2.5"
                  >
                    <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm font-medium text-text-primary">
                      <input
                        type="checkbox"
                        className="h-5 w-5 accent-[var(--color-primary)]"
                        checked={column.enabled}
                        aria-label={`${t('gov.columnEnabled')}: ${column.label}`}
                        onChange={(e) =>
                          setColumnsDraft((prev) =>
                            (prev ?? []).map((col, i) =>
                              i === index ? { ...col, enabled: e.target.checked } : col,
                            ),
                          )
                        }
                      />
                    </label>
                    <Input
                      value={column.label}
                      aria-label={t('gov.columnLabel')}
                      disabled={!column.enabled}
                      onChange={(e) =>
                        setColumnsDraft((prev) =>
                          (prev ?? []).map((col, i) =>
                            i === index ? { ...col, label: e.target.value } : col,
                          ),
                        )
                      }
                    />
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Missing data */}
          {missingCount > 0 ? (
            <section className="rounded-2xl border border-error-300 bg-error-50 p-4 dark:border-error-700 dark:bg-error-950 sm:p-5">
              <h2 className="flex items-center gap-2 text-base font-extrabold text-error-800 dark:text-error-100">
                <AlertTriangle className="h-5 w-5" aria-hidden />
                {t('gov.missingTitle', { count: missingCount })}
              </h2>
              <p className="mb-3 mt-1 text-sm text-error-700 dark:text-error-200">
                {t('gov.missingHint')}
              </p>
              <div className="overflow-x-auto rounded-xl bg-surface-primary">
                <table className="w-full min-w-[640px] text-sm">
                  <thead>
                    <tr className="border-b border-border-light bg-surface-tertiary text-start text-text-muted">
                      <th className="px-4 py-2.5 text-start font-semibold">
                        {t('gov.missingStudent')}
                      </th>
                      <th className="px-3 py-2.5 text-start font-semibold">
                        {t('gov.missingField')}
                      </th>
                      <th className="px-3 py-2.5 text-start font-semibold">
                        {t('gov.missingFix')}
                      </th>
                      <th className="px-3 py-2.5" />
                    </tr>
                  </thead>
                  <tbody>
                    {missing.map((item, index) => (
                      <tr
                        key={`${item.studentName}-${item.field}-${index}`}
                        className="border-b border-border-light/60 last:border-0"
                      >
                        <td className="px-4 py-2.5 font-medium text-text-primary">
                          {item.studentName || '—'}
                        </td>
                        <td className="px-3 py-2.5 text-text-primary">{item.field || '—'}</td>
                        <td className="px-3 py-2.5 text-text-secondary">
                          {item.fixHintAr || '—'}
                        </td>
                        <td className="px-3 py-2.5 text-end">
                          <Link
                            href={
                              item.studentId
                                ? `/${locale}/admin/students/${item.studentId}`
                                : `/${locale}/admin/students`
                            }
                            className="inline-flex min-h-11 items-center rounded-xl px-3 text-sm font-semibold text-primary hover:bg-primary/10"
                          >
                            {item.studentId
                              ? t('gov.openStudentFile')
                              : t('gov.fixInStudents')}
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          ) : null}

          {/* Preview */}
          <section className={cardClass}>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-extrabold text-text-primary">
                {t('gov.previewTitle')}
                {templateLabel ? ` — ${templateLabel}` : ''}
              </h2>
              {preview ? (
                <p className="text-sm font-semibold text-text-secondary">
                  {t('gov.totalRows', { count: preview.total })}
                </p>
              ) : null}
            </div>
            {previewQuery.isLoading || previewQuery.isFetching ? (
              <div className="flex items-center gap-3 p-10 text-text-secondary">
                <Loader2 className="h-6 w-6 animate-spin text-primary" aria-hidden />
                {t('gov.previewLoading')}
              </div>
            ) : previewQuery.isError ? (
              <div className="flex flex-col items-center gap-3 p-10 text-center">
                <AlertTriangle className="h-8 w-8 text-error-600" aria-hidden />
                <p className="text-sm font-medium text-text-primary">
                  {printingServerMessage(previewQuery.error) ?? t('gov.previewError')}
                </p>
                <Button variant="outline" onClick={() => void previewQuery.refetch()}>
                  {t('common.retry')}
                </Button>
              </div>
            ) : !preview || preview.rows.length === 0 ? (
              <p className="p-10 text-center text-sm text-text-secondary">
                {t('gov.emptyPreview')}
              </p>
            ) : (
              <>
                {preview.rows.length < preview.total ? (
                  <p className="mb-3 text-xs font-medium text-text-muted">
                    {t('gov.previewRowsNote', {
                      shown: preview.rows.length,
                      total: preview.total,
                    })}
                  </p>
                ) : null}
                <div className="max-h-[60vh] overflow-auto rounded-xl border border-border-light">
                  <table className="w-full min-w-[720px] text-sm">
                    <thead className="sticky top-0">
                      <tr className="bg-surface-tertiary text-text-muted">
                        {enabledColumns.map((col) => (
                          <th
                            key={col.key}
                            className="border-b border-border-light px-3 py-2.5 text-start font-semibold"
                          >
                            {col.label}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {preview.rows.map((row, rowIndex) => (
                        <tr
                          key={rowIndex}
                          className="border-b border-border-light/60 last:border-0"
                        >
                          {enabledColumns.map((col) => (
                            <td
                              key={col.key}
                              className="px-3 py-2 text-text-primary tabular-nums"
                            >
                              {cellText(row[col.key]) || '—'}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </section>
        </>
      )}

      <ConfirmModal
        isOpen={blockedMissing !== null}
        onClose={() => setBlockedMissing(null)}
        onConfirm={() => void downloadCsv(true)}
        title={t('gov.exportBlockedTitle')}
        message={t('gov.exportBlockedBody', { count: blockedMissing?.length ?? 0 })}
        confirmText={t('gov.exportAnyway')}
        cancelText={t('common.cancel')}
        isLoading={exporting}
        variant="warning"
      />
    </div>
  );
}
