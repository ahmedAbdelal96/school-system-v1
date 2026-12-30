'use client';

/**
 * The single "طباعة / PDF" action for every document in the system.
 *
 * One click opens a preview with the context already filled in
 * (identity, title, year/term/class, computed overview) and the
 * paper options pre-selected for that document type; a second click
 * prints through the browser with exact @page rules (A4 / A5 /
 * thermal 80mm, portrait / landscape, page numbers, repeating
 * footer). Saving as PDF is the browser's own destination — we say
 * so plainly, and show the server's pdf-capability reason when the
 * backend reports it cannot generate PDFs itself.
 *
 * Sensitive documents (certificates, receipts) are logged through
 * POST /printing/log fire-and-forget: logging never delays or
 * blocks printing.
 */
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useLocale, useTranslations } from 'next-intl';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { FileSpreadsheet, Info, Loader2, Printer } from 'lucide-react';
import Button from '@/components/ui/button/Button';
import { Modal } from '@/components/ui/modal';
import { printingApi } from '@/lib/api/printing';
import { usePrintIdentity } from '../usePrintIdentity';
import { exportSheetsToExcel, type ExcelSheetData } from '../excel';
import { ReportShell, type OverviewItem } from './ReportShell';

export type PaperSize = 'A4' | 'A5' | 'thermal80';
export type PrintOrientation = 'portrait' | 'landscape';

export interface PrintDocumentProps {
  /** Document title as it prints, e.g. كشف درجات فصل. */
  title: string;
  subtitle?: string;
  contextLines?: string[];
  overview?: OverviewItem[];
  /** Machine type for the print log, e.g. 'certificate', 'fee-receipt'. */
  documentType: string;
  referenceId?: string;
  /** Certificates/receipts: log every print (fire-and-forget). */
  sensitive?: boolean;
  defaultPaper?: PaperSize;
  defaultOrientation?: PrintOrientation;
  showSignatures?: boolean;
  /** 'minimal' when the content carries its own header (certificates). */
  shellVariant?: 'full' | 'minimal';
  /**
   * Document body. Either ready content, or `prepare` for bulk
   * documents that must fetch first (whole-class certificates,
   * all-section timetables): one click fetches, then previews.
   */
  content?: ReactNode;
  prepare?: () => Promise<
    | ReactNode
    | { content: ReactNode; overview?: OverviewItem[]; countLabel?: string }
  >;
  /** Extra line in the preview, e.g. how many documents are included. */
  countLabel?: string;
}

export interface PrintButtonProps extends PrintDocumentProps {
  label?: string;
  variant?: 'primary' | 'outline' | 'secondary' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  disabled?: boolean;
  className?: string;
}

const PAPER_WIDTH_MM: Record<PaperSize, { portrait: number; landscape: number }> = {
  A4: { portrait: 210, landscape: 297 },
  A5: { portrait: 148, landscape: 210 },
  thermal80: { portrait: 80, landscape: 80 },
};

function pageCss(paper: PaperSize, orientation: PrintOrientation, footerNote: string, pageOf: string) {
  // Thermal rolls need an explicit height: `80mm auto` is ignored
  // by Chromium's PDF/print pipeline and falls back to Letter
  // (verified with headless Chromium); 297mm pages flow on the roll.
  const size =
    paper === 'thermal80' ? '80mm 297mm' : `${paper} ${orientation}`;
  const margin = paper === 'thermal80' ? '4mm' : paper === 'A5' ? '10mm' : '12mm';
  const escape = (value: string) => value.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
  const [pageWord, ofWord] = pageOf.split('{page}');
  const pageCounter = `${escape(pageWord ?? '')}" counter(page) "${escape(
    (ofWord ?? '').replace('{pages}', ''),
  )}" counter(pages)`;
  return `
    @media print {
      @page {
        size: ${size};
        margin: ${margin};
        @bottom-center {
          content: "${pageCounter}";
          font-size: 9pt;
          color: #6b7280;
        }
        ${
          footerNote && paper !== 'thermal80'
            ? `@bottom-right { content: "${escape(footerNote.slice(0, 80))}"; font-size: 8pt; color: #6b7280; }`
            : ''
        }
      }
      body * { visibility: hidden !important; }
      .printing-root, .printing-root * { visibility: visible !important; }
      .printing-root {
        position: absolute; inset: 0 auto auto 0; width: 100%;
        background: #fff !important;
      }
      .printing-root header, .printing-root aside { display: block !important; }
      .printing-copy { break-after: page; }
      .printing-copy:last-child { break-after: auto; }
      .printing-page-break { break-after: page; }
      .printing-root thead { display: table-header-group; }
      .printing-root tr { break-inside: avoid; }
    }
  `;
}

export function PrintButton({
  label,
  variant = 'outline',
  size = 'md',
  disabled = false,
  className,
  title,
  subtitle,
  contextLines,
  overview,
  documentType,
  referenceId,
  sensitive = false,
  defaultPaper = 'A4',
  defaultOrientation = 'portrait',
  showSignatures = true,
  shellVariant = 'full',
  content,
  prepare,
  countLabel,
}: PrintButtonProps) {
  const t = useTranslations('printing');
  const locale = useLocale();
  const { identity, source, printedByName } = usePrintIdentity();
  const [open, setOpen] = useState(false);
  const [preparing, setPreparing] = useState(false);
  const [preparedContent, setPreparedContent] = useState<ReactNode>(null);
  const [preparedOverview, setPreparedOverview] = useState<OverviewItem[] | undefined>(
    undefined,
  );
  const [preparedCountLabel, setPreparedCountLabel] = useState<string | undefined>(
    undefined,
  );
  const [paper, setPaper] = useState<PaperSize>(defaultPaper);
  const [orientation, setOrientation] = useState<PrintOrientation>(defaultOrientation);
  const [copies, setCopies] = useState(1);
  const [printing, setPrinting] = useState(false);
  const [printStamp, setPrintStamp] = useState<Date>(() => new Date());

  // Honest PDF capability, fetched only when a preview opens.
  const pdfCapabilityQuery = useQuery({
    queryKey: ['printing', 'pdf-capability'],
    queryFn: () => printingApi.getPdfCapability(),
    enabled: open,
    staleTime: 10 * 60 * 1000,
    retry: 0,
  });

  useEffect(() => {
    if (!printing) return;
    const cleanup = () => setPrinting(false);
    window.addEventListener('afterprint', cleanup);
    const timer = window.setTimeout(() => window.print(), 90);
    // Some browsers never fire afterprint (cancelled dialog in an
    // iframe); clear the print root either way after a grace period.
    const fallback = window.setTimeout(cleanup, 60_000);
    return () => {
      window.removeEventListener('afterprint', cleanup);
      window.clearTimeout(timer);
      window.clearTimeout(fallback);
    };
  }, [printing]);

  const body = prepare ? preparedContent : content;
  const compact = paper === 'thermal80';
  const sheetWidthMm = PAPER_WIDTH_MM[paper][orientation];

  const shell = (key?: string) => (
    <ReportShell
      key={key}
      identity={identity}
      title={title}
      subtitle={subtitle}
      contextLines={contextLines}
      overview={preparedOverview ?? overview}
      compact={compact}
      variant={shellVariant}
      showSignatures={showSignatures}
      printedByName={printedByName}
      printedAt={printStamp}
    >
      {body}
    </ReportShell>
  );

  const openPreview = async () => {
    setPrintStamp(new Date());
    setPaper(defaultPaper);
    setOrientation(defaultOrientation);
    setCopies(1);
    if (prepare) {
      setPreparing(true);
      try {
        const result = await prepare();
        if (
          result !== null &&
          typeof result === 'object' &&
          !Array.isArray(result) &&
          'content' in (result as Record<string, unknown>)
        ) {
          const prepared = result as {
            content: ReactNode;
            overview?: OverviewItem[];
            countLabel?: string;
          };
          setPreparedContent(prepared.content);
          setPreparedOverview(prepared.overview);
          setPreparedCountLabel(prepared.countLabel);
        } else {
          setPreparedContent(result as ReactNode);
          setPreparedOverview(undefined);
          setPreparedCountLabel(undefined);
        }
      } catch {
        toast.error(t('preview.prepareError'));
        setPreparing(false);
        return;
      }
      setPreparing(false);
    }
    setOpen(true);
  };

  const doPrint = () => {
    if (sensitive) {
      // Fire-and-forget: never block or delay the print dialog.
      printingApi.logPrint({
        documentType,
        referenceId,
        title,
        copies,
      });
    }
    setPrinting(true);
  };

  const optionButton = (active: boolean) =>
    `inline-flex min-h-11 items-center justify-center rounded-xl border px-3.5 text-sm font-semibold transition-colors ${
      active
        ? 'border-primary bg-primary/10 text-primary'
        : 'border-border-light bg-surface-primary text-text-primary hover:bg-surface-tertiary'
    }`;

  const pdfNote = useMemo(() => {
    const capability = pdfCapabilityQuery.data;
    if (capability && !capability.serverPdf && capability.reasonAr && locale.startsWith('ar')) {
      return capability.reasonAr;
    }
    return t('preview.pdfHint');
  }, [pdfCapabilityQuery.data, locale, t]);

  return (
    <>
      <Button
        variant={variant}
        size={size}
        disabled={disabled || preparing}
        isLoading={preparing}
        onClick={() => void openPreview()}
        startIcon={preparing ? undefined : <Printer className="h-4 w-4" aria-hidden />}
        className={className}
      >
        {preparing ? t('preview.preparing') : (label ?? t('common.printPdf'))}
      </Button>

      <Modal
        isOpen={open}
        onClose={() => setOpen(false)}
        className="max-h-[94vh] w-full max-w-5xl overflow-auto p-4 sm:p-6"
      >
        <div className="space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="text-lg font-extrabold text-text-primary">
                {t('preview.title')} — {title}
              </h3>
              {preparedCountLabel ?? countLabel ? (
                <p className="mt-0.5 text-sm font-medium text-text-secondary">
                  {preparedCountLabel ?? countLabel}
                </p>
              ) : null}
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" onClick={() => setOpen(false)}>
                {t('common.close')}
              </Button>
              <Button
                onClick={doPrint}
                startIcon={<Printer className="h-4 w-4" aria-hidden />}
              >
                {t('preview.printNow')}
              </Button>
            </div>
          </div>

          {/* Paper / orientation / copies, pre-selected for this document */}
          <div className="flex flex-wrap items-end gap-x-6 gap-y-3 rounded-2xl border border-border-light bg-surface-secondary p-3.5">
            <div>
              <p className="form-label mb-1.5">{t('preview.paper')}</p>
              <div className="flex gap-1.5" role="group" aria-label={t('preview.paper')}>
                {(
                  [
                    ['A4', t('preview.paperA4')],
                    ['A5', t('preview.paperA5')],
                    ['thermal80', t('preview.paperThermal')],
                  ] as Array<[PaperSize, string]>
                ).map(([value, text]) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={paper === value}
                    className={optionButton(paper === value)}
                    onClick={() => {
                      setPaper(value);
                      if (value === 'thermal80') setOrientation('portrait');
                    }}
                  >
                    {text}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <p className="form-label mb-1.5">{t('preview.orientation')}</p>
              <div className="flex gap-1.5" role="group" aria-label={t('preview.orientation')}>
                {(
                  [
                    ['portrait', t('preview.portrait')],
                    ['landscape', t('preview.landscape')],
                  ] as Array<[PrintOrientation, string]>
                ).map(([value, text]) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={orientation === value}
                    disabled={compact}
                    className={`${optionButton(orientation === value)} disabled:cursor-not-allowed disabled:opacity-40`}
                    onClick={() => setOrientation(value)}
                  >
                    {text}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="form-label mb-1.5 block" htmlFor="printing-copies">
                {t('preview.copies')}
              </label>
              <input
                id="printing-copies"
                type="number"
                min={1}
                max={50}
                value={copies}
                onChange={(event) =>
                  setCopies(Math.min(50, Math.max(1, Number(event.target.value) || 1)))
                }
                className="h-11 w-20 rounded-xl border border-border-light bg-surface-primary px-3 text-center text-sm font-bold text-text-primary focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              />
            </div>
            <p className="w-full text-xs text-text-muted">{t('preview.copiesHint')}</p>
          </div>

          {source !== 'server' ? (
            <p className="flex items-start gap-2 rounded-xl border border-warning-300 bg-warning-50 p-3 text-sm text-warning-800 dark:border-warning-700 dark:bg-warning-950 dark:text-warning-100">
              <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
              {source === 'fallback' ? t('preview.identityFallback') : t('preview.identityMissing')}
            </p>
          ) : null}
          {sensitive ? (
            <p className="flex items-start gap-2 rounded-xl border border-border-light bg-surface-secondary p-3 text-sm text-text-secondary">
              <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
              {t('preview.sensitiveNote')}
            </p>
          ) : null}

          {/* Live sheet preview at the chosen paper width */}
          <div className="max-h-[58vh] overflow-auto rounded-2xl bg-gray-200 p-3 dark:bg-gray-800 sm:p-5">
            <div
              className="mx-auto bg-white shadow-lg"
              style={{
                width: `${sheetWidthMm}mm`,
                maxWidth: 'none',
                padding: compact ? '4mm' : '12mm',
                zoom: sheetWidthMm > 220 ? 0.62 : sheetWidthMm > 160 ? 0.78 : 1,
              }}
            >
              {shell()}
            </div>
          </div>

          <p className="flex items-start gap-2 text-xs text-text-muted">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
            {pdfCapabilityQuery.isLoading ? (
              <span className="inline-flex items-center gap-1.5">
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
                {t('preview.pdfHint')}
              </span>
            ) : (
              pdfNote
            )}
          </p>
        </div>
      </Modal>

      {/* Print root: portalled to <body>, hidden on screen, the only
          thing visible in print. Copies are real pages in the
          document, so the count is exact in every browser. */}
      {printing && typeof document !== 'undefined'
        ? createPortal(
            <div className="printing-root hidden print:block" aria-hidden>
              <style>
                {pageCss(
                  paper,
                  orientation,
                  identity.settings.footerNote,
                  t('shell.pageOf', { page: '{page}', pages: '{pages}' }),
                )}
              </style>
              {Array.from({ length: copies }, (_, index) => (
                <div key={index} className="printing-copy">
                  {shell(`copy-${index}`)}
                </div>
              ))}
            </div>,
            document.body,
          )
        : null}
    </>
  );
}

/** Excel twin of PrintButton, fed with the same screen data. */
export function ExcelButton({
  filename,
  sheets,
  label,
  variant = 'outline',
  size = 'md',
  disabled = false,
  className,
}: {
  filename: string;
  sheets: ExcelSheetData[] | (() => ExcelSheetData[] | Promise<ExcelSheetData[]>);
  label?: string;
  variant?: 'primary' | 'outline' | 'secondary' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  disabled?: boolean;
  className?: string;
}) {
  const t = useTranslations('printing');
  const locale = useLocale();
  const [exporting, setExporting] = useState(false);

  const run = async () => {
    setExporting(true);
    try {
      const data = typeof sheets === 'function' ? await sheets() : sheets;
      await exportSheetsToExcel(filename, data, locale.startsWith('ar'));
      toast.success(t('common.exported'));
    } catch {
      toast.error(t('common.exportError'));
    } finally {
      setExporting(false);
    }
  };

  return (
    <Button
      variant={variant}
      size={size}
      disabled={disabled || exporting}
      isLoading={exporting}
      onClick={() => void run()}
      startIcon={exporting ? undefined : <FileSpreadsheet className="h-4 w-4" aria-hidden />}
      className={className}
    >
      {label ?? t('common.exportExcel')}
    </Button>
  );
}
