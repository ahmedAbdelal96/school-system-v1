'use client';

/**
 * Printable fee tax invoice (ZATCA QR + ETA JSON export) opened from
 * the fees screen for the selected invoice, or standalone by route.
 *
 * Honesty rules: totals/lines/QR come only from the server response;
 * a missing QR or unready ETA document is stated plainly with the
 * next step (complete tax settings), never replaced with invented
 * values, and nothing here claims official approval or submission.
 *
 * QR note: `zatcaQrPngDataUrl` is the scannable PNG of the ZATCA TLV
 * payload and renders as the QR image; `zatcaQrBase64` is the raw TLV
 * text, shown selectable only when no image arrived, so the data is
 * never lost or faked.
 */
import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { useQuery } from '@tanstack/react-query';
import { Download, FileWarning, ReceiptText } from 'lucide-react';
import Button from '@/components/ui/button/Button';
import { Modal } from '@/components/ui/modal';
import { Link } from '@/i18n/navigation';
import { PrintButton, PrintTable, ReportShell, usePrintIdentity } from '@/features/printing';
import {
  yearCloseTaxApi,
  yearCloseTaxErrorStatus,
  yearCloseTaxServerMessage,
  type LabelledValue,
  type TaxInvoice,
} from '@/lib/api/year-close-tax';
import { taxSettingsQueryKey } from './TaxSettingsPage';
import {
  ErrorCard,
  LabelledRows,
  LoadingCard,
  cardClass,
  formatDateTime,
  formatMoney,
  formatNumber,
  humanizeKey,
} from './shared';

function qrImageSrc(zatcaQrBase64: string): string | null {
  const value = zatcaQrBase64.trim();
  if (!value) return null;
  if (value.startsWith('data:image/')) return value;
  if (value.startsWith('iVBOR')) return `data:image/png;base64,${value}`;
  if (value.startsWith('/9j/')) return `data:image/jpeg;base64,${value}`;
  if (value.startsWith('R0lGOD')) return `data:image/gif;base64,${value}`;
  return null;
}

export function TaxInvoiceView({ invoiceId }: { invoiceId: string }) {
  const t = useTranslations('feesFinance');
  const locale = useLocale();
  const { identity, printedByName } = usePrintIdentity();

  const invoiceQuery = useQuery({
    queryKey: ['fees', 'tax-invoice', invoiceId],
    queryFn: () => yearCloseTaxApi.getTaxInvoice(invoiceId),
    enabled: Boolean(invoiceId),
    retry: 1,
  });
  const settingsQuery = useQuery({
    queryKey: taxSettingsQueryKey,
    queryFn: () => yearCloseTaxApi.getTaxSettings(),
    retry: 0,
  });

  const settings = settingsQuery.data;
  const taxNotConfigured = Boolean(
    settings &&
      !settings.country &&
      !settings.vatNumber &&
      !settings.eta.sellerTaxId,
  );

  const notConfiguredBanner = taxNotConfigured ? (
    <div className="flex flex-wrap items-start gap-3 rounded-xl border border-warning-300 bg-warning-50 p-4 dark:border-warning-700 dark:bg-warning-950">
      <FileWarning
        className="mt-0.5 h-5 w-5 shrink-0 text-warning-700 dark:text-warning-300"
        aria-hidden
      />
      <div className="min-w-0 flex-1">
        <p className="font-bold text-warning-900 dark:text-warning-50">
          {t('taxInvoice.notConfiguredTitle')}
        </p>
        <p className="mt-1 text-sm text-warning-800 dark:text-warning-100">
          {t('taxInvoice.notConfiguredBody')}
        </p>
      </div>
      <Link
        href="/admin/printing/tax-settings"
        className="inline-flex min-h-11 items-center rounded-xl bg-primary px-4 text-sm font-medium text-white"
      >
        {t('taxInvoice.openTaxSettings')}
      </Link>
    </div>
  ) : null;

  if (invoiceQuery.isLoading) {
    return (
      <div className="space-y-4">
        {notConfiguredBanner}
        <LoadingCard label={t('taxInvoice.loading')} />
      </div>
    );
  }

  if (invoiceQuery.isError || !invoiceQuery.data) {
    const status = yearCloseTaxErrorStatus(invoiceQuery.error);
    const serverMessage = yearCloseTaxServerMessage(invoiceQuery.error);
    const looksUnconfigured =
      taxNotConfigured ||
      status === 422 ||
      (serverMessage != null &&
        /tax|vat|zatca|eta|ضريب|تهيئة|إعداد/i.test(serverMessage));
    if (status === 403) {
      return (
        <ErrorCard
          title={t('taxInvoice.forbiddenTitle')}
          body={t('taxInvoice.forbiddenBody')}
          forbidden
        />
      );
    }
    if (looksUnconfigured) {
      return (
        <div className="space-y-4">
          {notConfiguredBanner ?? (
            <div className="rounded-xl border border-warning-300 bg-warning-50 p-4 dark:border-warning-700 dark:bg-warning-950">
              <p className="font-bold text-warning-900 dark:text-warning-50">
                {t('taxInvoice.notConfiguredTitle')}
              </p>
              <p className="mt-1 text-sm text-warning-800 dark:text-warning-100">
                {serverMessage ?? t('taxInvoice.notConfiguredBody')}
              </p>
              <Link
                href="/admin/printing/tax-settings"
                className="mt-3 inline-flex min-h-11 items-center rounded-xl bg-primary px-4 text-sm font-medium text-white"
              >
                {t('taxInvoice.openTaxSettings')}
              </Link>
            </div>
          )}
          <Button variant="outline" onClick={() => void invoiceQuery.refetch()}>
            {t('taxInvoice.retry')}
          </Button>
        </div>
      );
    }
    return (
      <ErrorCard
        title={t('taxInvoice.loadError')}
        body={serverMessage ?? t('taxInvoice.loadError')}
        retryLabel={t('taxInvoice.retry')}
        onRetry={() => void invoiceQuery.refetch()}
      />
    );
  }

  const invoice: TaxInvoice = invoiceQuery.data;
  const money = (value: number | null) =>
    formatMoney(locale, value, invoice.currency);
  const partyLabel = (key: string) => {
    const last = key.split('.').pop() ?? key;
    return t.has(`taxInvoice.partyLabels.${last}` as never)
      ? t(`taxInvoice.partyLabels.${last}` as never)
      : humanizeKey(key);
  };
  const qrSrc =
    qrImageSrc(invoice.zatcaQrPngDataUrl) ?? qrImageSrc(invoice.zatcaQrBase64);
  const etaReady = invoice.eta.document != null;

  const partyBlock = (title: string, rows: LabelledValue[]) =>
    rows.length > 0 ? (
      <div className="min-w-0 flex-1 rounded-lg border border-gray-300 p-3">
        <p className="mb-1 text-sm font-extrabold">{title}</p>
        {rows.map((row, index) => (
          <p key={`${row.key}-${index}`} className="text-sm leading-relaxed">
            <span className="font-semibold text-gray-600">
              {partyLabel(row.key)}:{' '}
            </span>
            <span className="tabular-nums">
              {row.count !== undefined ? formatNumber(locale, row.count) : row.value}
            </span>
          </p>
        ))}
      </div>
    ) : null;

  const documentBody = (
    <div>
      <div className="mb-4 flex flex-wrap gap-3">
        {partyBlock(t('taxInvoice.seller'), invoice.seller)}
        {partyBlock(t('taxInvoice.buyer'), invoice.buyer)}
      </div>
      {invoice.lines.length === 0 ? (
        <p className="py-4 text-center text-sm text-gray-600">
          {t('taxInvoice.emptyLines')}
        </p>
      ) : (
        <PrintTable
          headers={[
            t('taxInvoice.columns.description'),
            t('taxInvoice.columns.quantity'),
            t('taxInvoice.columns.unitPrice'),
            t('taxInvoice.columns.amount'),
            t('taxInvoice.columns.vat'),
            t('taxInvoice.columns.total'),
          ]}
          align={['start', 'center', 'end', 'end', 'end', 'end']}
          rows={invoice.lines.map((line) => [
            line.description || '—',
            formatNumber(locale, line.quantity),
            money(line.unitPrice),
            money(line.amount),
            money(line.vatAmount),
            money(line.total),
          ])}
          footerRow={[
            t('taxInvoice.total'),
            '',
            '',
            money(invoice.subtotal),
            money(invoice.vatTotal),
            money(invoice.total),
          ]}
        />
      )}
      <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
        <dl className="min-w-56 text-sm">
          {[
            [t('taxInvoice.subtotal'), money(invoice.subtotal)],
            [t('taxInvoice.vatTotal'), money(invoice.vatTotal)],
            [t('taxInvoice.total'), money(invoice.total)],
            ...(invoice.currency
              ? [[t('taxInvoice.currency'), invoice.currency] as [string, string]]
              : []),
          ].map(([label, value]) => (
            <div
              key={label}
              className="flex items-center justify-between gap-6 border-b border-gray-200 py-1.5 last:border-0"
            >
              <dt className="text-gray-600">{label}</dt>
              <dd className="font-extrabold tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
        <div className="text-center">
          <p className="mb-1 text-xs font-bold text-gray-600">
            {t('taxInvoice.zatcaQr')}
          </p>
          {qrSrc ? (
            // Plain img: the server QR must print exactly as returned.
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={qrSrc}
              alt={t('taxInvoice.zatcaQrAlt')}
              className="mx-auto h-32 w-32 object-contain"
            />
          ) : invoice.zatcaQrBase64 ? (
            <code
              dir="ltr"
              className="block max-w-56 break-all rounded-lg border border-gray-300 bg-gray-50 p-2 text-[10px] leading-relaxed text-gray-700"
            >
              {invoice.zatcaQrBase64}
            </code>
          ) : (
            <p className="max-w-56 text-xs leading-relaxed text-gray-500">
              {t('taxInvoice.zatcaMissing')}
            </p>
          )}
        </div>
      </div>
    </div>
  );

  const overview = [
    { label: t('taxInvoice.subtotal'), value: money(invoice.subtotal) },
    { label: t('taxInvoice.vatTotal'), value: money(invoice.vatTotal) },
    { label: t('taxInvoice.total'), value: money(invoice.total) },
  ];
  const contextLines = [
    invoice.invoiceNumber
      ? `${t('taxInvoice.invoiceNumber')}: ${invoice.invoiceNumber}`
      : '',
    invoice.issuedAt
      ? `${t('taxInvoice.issuedAt')}: ${formatDateTime(locale, invoice.issuedAt)}`
      : '',
  ].filter(Boolean);

  const downloadEta = () => {
    const blob = new Blob([JSON.stringify(invoice.eta.document, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `eta-${invoice.invoiceNumber || invoiceId}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      {notConfiguredBanner}
      <div className="flex flex-wrap items-center gap-2">
        <PrintButton
          title={t('taxInvoice.title')}
          subtitle={t('taxInvoice.subtitle')}
          contextLines={contextLines}
          overview={overview}
          documentType="tax-invoice"
          referenceId={invoiceId}
          sensitive
          defaultPaper="A4"
          content={documentBody}
        />
        <Button
          variant="outline"
          disabled={!etaReady}
          startIcon={<Download className="h-4 w-4" />}
          onClick={downloadEta}
        >
          {t('taxInvoice.etaExport')}
        </Button>
        {invoice.eta.status ? (
          <span className="text-xs text-text-muted">
            {t('taxInvoice.etaStatus', { status: invoice.eta.status })}
          </span>
        ) : null}
      </div>
      {!etaReady ? (
        <p className="text-xs leading-relaxed text-text-muted">
          {t('taxInvoice.etaNotReady')}
        </p>
      ) : null}
      <div className={`${cardClass} overflow-x-auto`}>
        <ReportShell
          identity={identity}
          title={t('taxInvoice.title')}
          subtitle={t('taxInvoice.subtitle')}
          contextLines={contextLines}
          overview={overview}
          printedByName={printedByName}
        >
          {documentBody}
        </ReportShell>
      </div>
      {/* Party rows also listed for screen readers / small screens */}
      <div className="sr-only">
        <LabelledRows
          rows={[...invoice.seller, ...invoice.buyer]}
          labelFor={partyLabel}
          countLabel={(count) => formatNumber(locale, count)}
        />
      </div>
    </div>
  );
}

/** Button + modal used from the fees screen for the selected invoice. */
export default function TaxInvoicePanel({
  invoiceId,
  disabled = false,
}: {
  invoiceId?: string;
  disabled?: boolean;
}) {
  const t = useTranslations('feesFinance');
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        variant="outline"
        disabled={disabled || !invoiceId}
        startIcon={<ReceiptText className="h-4 w-4" />}
        onClick={() => setOpen(true)}
      >
        {t('taxInvoice.button')}
      </Button>
      <Modal
        isOpen={open && Boolean(invoiceId)}
        onClose={() => setOpen(false)}
        className="max-w-4xl p-6"
        title={t('taxInvoice.title')}
        description={t('taxInvoice.subtitle')}
        closeLabel={t('taxInvoice.close')}
      >
        {invoiceId ? <TaxInvoiceView invoiceId={invoiceId} /> : null}
      </Modal>
    </>
  );
}
