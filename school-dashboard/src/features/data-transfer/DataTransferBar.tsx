'use client';

import { useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Loader2,
  Printer,
  Upload,
  X,
} from 'lucide-react';
import {
  CommitResult,
  ExportType,
  ImportType,
  PreviewResult,
  commitImport,
  downloadErrorRows,
  downloadExport,
  downloadTemplate,
  fetchExport,
  parseSpreadsheet,
  previewImport,
  printStatement,
} from './api';

interface Props {
  importType?: ImportType;
  exportType?: ExportType;
  exportParams?: { classId?: string; from?: string; to?: string; overdueOnly?: boolean };
  printTitle?: string;
}

const btn =
  'inline-flex min-h-11 items-center gap-2 rounded-xl border border-border-light bg-surface-primary px-4 text-sm font-medium text-text-primary transition hover:bg-surface-tertiary disabled:opacity-50';
const primaryBtn =
  'inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-50';

function errorMessage(error: unknown, fallback: string): string {
  const data = (error as { response?: { data?: { message?: string } } })?.response?.data;
  return data?.message ?? fallback;
}

/**
 * Import/export actions mounted on the list screens themselves.
 * Import is 3 clicks after choosing the file: template → file → confirm,
 * with a full preview (per-row Arabic errors) before anything is saved.
 */
export default function DataTransferBar({ importType, exportType, exportParams, printTitle }: Props) {
  const t = useTranslations('dataTransfer');
  const queryClient = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<'file' | 'preview' | 'done'>('file');
  const [busy, setBusy] = useState(false);
  const [rows, setRows] = useState<Record<string, unknown>[]>([]);
  const [preview, setPreview] = useState<PreviewResult | null>(null);
  const [result, setResult] = useState<CommitResult | null>(null);
  const [strategy, setStrategy] = useState<'skip' | 'fail'>('skip');
  const [exporting, setExporting] = useState(false);

  const reset = () => {
    setStep('file');
    setRows([]);
    setPreview(null);
    setResult(null);
    setStrategy('skip');
    if (fileRef.current) fileRef.current.value = '';
  };

  const onFile = async (file: File | undefined) => {
    if (!file || !importType) return;
    setBusy(true);
    try {
      const parsed = await parseSpreadsheet(file);
      if (parsed.length === 0) {
        toast.error(t('fileError'));
        return;
      }
      const checked = await previewImport(importType, parsed);
      setRows(parsed);
      setPreview(checked);
      setStep('preview');
    } catch (error) {
      toast.error(errorMessage(error, t('fileError')));
    } finally {
      setBusy(false);
    }
  };

  const onConfirm = async () => {
    if (!importType) return;
    setBusy(true);
    try {
      const committed = await commitImport(importType, rows, strategy);
      setResult(committed);
      setStep('done');
      await queryClient.invalidateQueries();
    } catch (error) {
      toast.error(errorMessage(error, t('genericError')));
    } finally {
      setBusy(false);
    }
  };

  const onExport = async (format: 'xlsx' | 'csv' | 'print') => {
    if (!exportType) return;
    setExporting(true);
    try {
      const data = await fetchExport(exportType, exportParams);
      if (data.rows.length === 0) {
        toast.info(t('emptyExport'));
        return;
      }
      if (format === 'print') printStatement(data, printTitle ?? data.filename);
      else downloadExport(data, format);
      toast.success(
        data.truncated
          ? t('truncated', { count: data.rows.length })
          : t('exportDone', { count: data.rows.length }),
      );
    } catch (error) {
      toast.error(errorMessage(error, t('genericError')));
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      {importType && (
        <button type="button" className={btn} onClick={() => { reset(); setOpen(true); }}>
          <Upload className="h-4 w-4" aria-hidden />
          {t('import')}
        </button>
      )}
      {exportType && (
        <>
          <button type="button" className={btn} disabled={exporting} onClick={() => onExport('xlsx')}>
            {exporting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Download className="h-4 w-4" aria-hidden />}
            {t('export')}
          </button>
          <button type="button" className={btn} disabled={exporting} onClick={() => onExport('csv')}>
            <FileSpreadsheet className="h-4 w-4" aria-hidden />
            {t('exportCsv')}
          </button>
          {printTitle && (
            <button type="button" className={btn} disabled={exporting} onClick={() => onExport('print')}>
              <Printer className="h-4 w-4" aria-hidden />
              {t('printStatement')}
            </button>
          )}
        </>
      )}

      {open && importType && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label={t(`titles.${importType}`)}
        >
          <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-t-2xl bg-surface-primary p-5 shadow-xl sm:rounded-2xl">
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-text-primary">{t(`titles.${importType}`)}</h2>
                <p className="mt-1 text-sm text-text-secondary">
                  {step === 'file' ? t('stepFile') : step === 'preview' ? t('stepPreview') : t('stepDone')}
                </p>
              </div>
              <button
                type="button"
                aria-label={t('close')}
                className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-border-light text-text-primary hover:bg-surface-tertiary"
                onClick={() => setOpen(false)}
              >
                <X className="h-5 w-5" aria-hidden />
              </button>
            </div>

            {step === 'file' && (
              <div className="space-y-3">
                <button type="button" className={btn} onClick={() => downloadTemplate(importType)}>
                  <Download className="h-4 w-4" aria-hidden />
                  {t('template')}
                </button>
                <label className="flex min-h-28 cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-border-light p-6 text-center text-sm font-medium text-text-primary hover:bg-surface-tertiary">
                  {busy ? (
                    <Loader2 className="h-6 w-6 animate-spin" aria-hidden />
                  ) : (
                    <FileSpreadsheet className="h-6 w-6" aria-hidden />
                  )}
                  {busy ? t('checking') : t('chooseFile')}
                  <input
                    ref={fileRef}
                    type="file"
                    accept=".xlsx,.xls,.csv"
                    className="sr-only"
                    disabled={busy}
                    onChange={(e) => onFile(e.target.files?.[0])}
                  />
                </label>
              </div>
            )}

            {step === 'preview' && preview && (
              <div className="space-y-4">
                <p className="rounded-xl bg-surface-tertiary p-3 text-sm text-text-primary">
                  {t('summary', {
                    total: preview.total,
                    valid: preview.valid,
                    duplicates: preview.duplicates,
                    invalid: preview.invalid,
                  })}
                  <span className="mt-1 block text-text-secondary">{t('previewHint')}</span>
                </p>
                <ul className="max-h-72 space-y-2 overflow-y-auto">
                  {preview.rows
                    .filter((row) => row.status !== 'valid')
                    .map((row) => (
                      <li
                        key={row.rowNumber}
                        className="flex gap-2 rounded-xl border border-border-light p-3 text-sm"
                      >
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden />
                        <span className="text-text-primary">
                          <strong>
                            {t('row', { row: row.rowNumber })} — {row.summary} (
                            {row.status === 'duplicate' ? t('statusDuplicate') : t('statusInvalid')})
                          </strong>
                          <span className="block text-text-secondary">{row.errors.join('؛ ')}</span>
                        </span>
                      </li>
                    ))}
                </ul>
                {preview.valid > 0 && (preview.invalid > 0 || preview.duplicates > 0) && (
                  <div className="space-y-2 text-sm text-text-primary">
                    <label className="flex min-h-11 cursor-pointer items-center gap-2">
                      <input
                        type="radio"
                        name="strategy"
                        checked={strategy === 'skip'}
                        onChange={() => setStrategy('skip')}
                      />
                      {t('strategySkip')}
                    </label>
                    <label className="flex min-h-11 cursor-pointer items-center gap-2">
                      <input
                        type="radio"
                        name="strategy"
                        checked={strategy === 'fail'}
                        onChange={() => setStrategy('fail')}
                      />
                      {t('strategyFail')}
                    </label>
                  </div>
                )}
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    className={primaryBtn}
                    disabled={busy || preview.valid === 0}
                    onClick={onConfirm}
                  >
                    {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
                    {busy ? t('saving') : t('confirmSave', { count: preview.valid })}
                  </button>
                  <button type="button" className={btn} disabled={busy} onClick={reset}>
                    {t('back')}
                  </button>
                </div>
              </div>
            )}

            {step === 'done' && result && (
              <div className="space-y-4 text-center">
                <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" aria-hidden />
                <div>
                  <h3 className="text-base font-bold text-text-primary">{t('doneTitle')}</h3>
                  <p className="mt-1 text-sm text-text-secondary">
                    {t('doneBody', { created: result.created, skipped: result.skipped })}
                  </p>
                </div>
                <div className="flex flex-wrap justify-center gap-2">
                  {result.failedRows.length > 0 && (
                    <button
                      type="button"
                      className={btn}
                      onClick={() => downloadErrorRows(result.failedRows)}
                    >
                      <Download className="h-4 w-4" aria-hidden />
                      {t('downloadErrors')}
                    </button>
                  )}
                  <button type="button" className={primaryBtn} onClick={() => setOpen(false)}>
                    {t('close')}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
