'use client';

/**
 * The one document shell every printable screen renders inside:
 * school identity header (logo, names, contact, license), document
 * title + context (year / term / class...), a computed overview
 * strip, the document body, signatures, and a footer with who
 * printed it and when. Page numbers and the repeating footer note
 * come from the @page rules PrintButton injects.
 *
 * Styled with plain print-safe colors (not theme tokens) so the
 * sheet looks identical on screen preview, in print, and in the
 * browser's Save-as-PDF, in light or dark mode.
 */
import type { ReactNode } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import type { PrintIdentity } from '@/lib/api/printing';

export interface OverviewItem {
  label: string;
  value: string;
}

export interface ReportShellProps {
  identity: PrintIdentity;
  title: string;
  subtitle?: string;
  /** Prefilled context lines, e.g. academic year • term • class. */
  contextLines?: string[];
  /** Computed totals/counts from the document's own data. */
  overview?: OverviewItem[];
  /** Thermal receipts: centered compact header, no signatures. */
  compact?: boolean;
  /**
   * 'minimal' for documents that carry their own authoritative
   * header (published certificate snapshots): no identity header or
   * title is added, only the printed-by footer line.
   */
  variant?: 'full' | 'minimal';
  /** Hide the signature block (e.g. internal lists). Default: show when configured. */
  showSignatures?: boolean;
  printedByName?: string;
  /** Fixed print timestamp (preview); defaults to now at render. */
  printedAt?: Date;
  children: ReactNode;
}

export function ReportShell({
  identity,
  title,
  subtitle,
  contextLines = [],
  overview = [],
  compact = false,
  variant = 'full',
  showSignatures = true,
  printedByName,
  printedAt,
  children,
}: ReportShellProps) {
  const t = useTranslations('printing');
  const locale = useLocale();
  const isAr = locale.startsWith('ar');
  const { school, settings } = identity;
  const schoolName = (isAr ? school.nameAr || school.name : school.name || school.nameAr) || '';
  const secondaryName =
    school.nameAr && school.name && school.nameAr !== school.name
      ? isAr
        ? school.name
        : school.nameAr
      : '';
  const contactLine = [school.address, school.phone, school.email, school.website]
    .filter(Boolean)
    .join(' · ');
  const when = printedAt ?? new Date();
  const dateTime = when.toLocaleString(isAr ? 'ar-EG' : 'en-GB', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
  const signatures = showSignatures && !compact ? settings.signatures : [];

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      className="bg-white text-gray-900"
      style={{
        fontFamily:
          '"Noto Kufi Arabic Variable", "Noto Kufi Arabic", Inter, "Segoe UI", sans-serif',
        WebkitPrintColorAdjust: 'exact',
        printColorAdjust: 'exact',
      }}
    >
      {variant === 'minimal' ? null : (
        <>
      {/* Identity header */}
      <div
        className={
          compact
            ? 'border-b-2 border-gray-900 pb-3 text-center'
            : 'flex items-start gap-4 border-b-[3px] border-double border-gray-800 pb-4'
        }
      >
        {school.logo ? (
          // Plain img: the stored logo URL must print as-is, without
          // the image optimizer rewriting it.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={school.logo}
            alt={schoolName}
            className={
              compact
                ? 'mx-auto mb-2 h-14 w-14 object-contain'
                : 'h-16 w-16 shrink-0 object-contain'
            }
          />
        ) : null}
        <div className={compact ? '' : 'min-w-0 flex-1'}>
          {schoolName ? (
            <p className={compact ? 'text-lg font-extrabold' : 'text-2xl font-extrabold leading-snug'}>
              {schoolName}
            </p>
          ) : null}
          {secondaryName ? (
            <p className="text-sm font-medium text-gray-500">{secondaryName}</p>
          ) : null}
          {contactLine ? (
            <p className="mt-1 text-xs text-gray-600">{contactLine}</p>
          ) : null}
          {settings.licenseNumber ? (
            <p className="mt-0.5 text-xs text-gray-600">
              {t('shell.licenseNumber', { number: settings.licenseNumber })}
            </p>
          ) : null}
        </div>
        {!compact && settings.showPrintedBy ? (
          <div className="shrink-0 text-end text-xs leading-relaxed text-gray-500">
            <p>{t('shell.printedAt', { dateTime })}</p>
            {printedByName ? <p>{t('shell.printedBy', { name: printedByName })}</p> : null}
          </div>
        ) : null}
      </div>

      {/* Title + context */}
      <div className={compact ? 'py-3 text-center' : 'py-4 text-center'}>
        <h2 className={compact ? 'text-base font-extrabold' : 'text-xl font-extrabold'}>
          {title}
        </h2>
        {subtitle ? <p className="mt-1 text-sm text-gray-600">{subtitle}</p> : null}
        {contextLines.filter(Boolean).map((line) => (
          <p key={line} className="mt-0.5 text-sm font-medium text-gray-700">
            {line}
          </p>
        ))}
      </div>

      {/* Computed overview strip */}
      {overview.length > 0 ? (
        <div
          className="mb-4 flex flex-wrap gap-2"
          aria-label={title}
        >
          {overview.map((item) => (
            <div
              key={item.label}
              className="min-w-28 flex-1 rounded-lg border border-gray-300 bg-gray-50 px-3 py-2 text-center"
            >
              <p className="text-[11px] font-semibold text-gray-500">{item.label}</p>
              <p className="mt-0.5 text-base font-extrabold tabular-nums">{item.value}</p>
            </div>
          ))}
        </div>
      ) : null}

        </>
      )}

      {/* Document body */}
      <div>{children}</div>

      {/* Signatures */}
      {signatures.length > 0 ? (
        <div
          className="mt-12 grid gap-8 text-center"
          style={{
            gridTemplateColumns: `repeat(${Math.min(signatures.length, 4)}, minmax(0, 1fr))`,
          }}
        >
          {signatures.map((signature, index) => (
            <div key={`${signature.role}-${index}`}>
              <p className="mb-1 text-sm font-bold">{signature.role}</p>
              {signature.name ? (
                <p className="text-sm text-gray-700">{signature.name}</p>
              ) : null}
              <p className="mt-10 border-t border-gray-400 pt-1 text-xs text-gray-500">
                {signature.role}
              </p>
            </div>
          ))}
        </div>
      ) : null}

      {/* Footer */}
      <div className="mt-8 border-t border-gray-300 pt-2 text-center text-[11px] leading-relaxed text-gray-500">
        {settings.footerNote ? <p>{settings.footerNote}</p> : null}
        {(compact || variant === 'minimal') && settings.showPrintedBy ? (
          <p>
            {t('shell.printedAt', { dateTime })}
            {printedByName ? ` · ${t('shell.printedBy', { name: printedByName })}` : ''}
          </p>
        ) : null}
      </div>
    </div>
  );
}

/**
 * Print-safe table: repeating header on every page, rows never split
 * across pages, zebra rows light enough for office printers.
 */
export function PrintTable({
  headers,
  rows,
  footerRow,
  align,
  fontSize = 13,
}: {
  headers: string[];
  rows: ReactNode[][];
  footerRow?: ReactNode[];
  /** Per-column alignment; defaults to start, numbers usually center/end. */
  align?: Array<'start' | 'center' | 'end'>;
  fontSize?: number;
}) {
  const alignClass = (index: number) =>
    align?.[index] === 'center'
      ? 'text-center'
      : align?.[index] === 'end'
        ? 'text-end'
        : 'text-start';
  return (
    <table
      className="w-full border-collapse"
      style={{ fontSize, lineHeight: 1.5 }}
    >
      {headers.some((header) => header.trim()) ? (
      <thead>
        <tr className="bg-gray-100">
          {headers.map((header, index) => (
            <th
              key={`${header}-${index}`}
              className={`border border-gray-400 px-2.5 py-2 font-bold ${alignClass(index)}`}
            >
              {header}
            </th>
          ))}
        </tr>
      </thead>
      ) : null}
      <tbody>
        {rows.map((row, rowIndex) => (
          <tr
            key={rowIndex}
            className={rowIndex % 2 === 1 ? 'bg-gray-50' : ''}
            style={{ breakInside: 'avoid' }}
          >
            {row.map((cell, cellIndex) => (
              <td
                key={cellIndex}
                className={`border border-gray-300 px-2.5 py-1.5 align-top tabular-nums ${alignClass(cellIndex)}`}
              >
                {cell}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
      {footerRow ? (
        <tfoot>
          <tr className="bg-gray-100 font-extrabold">
            {footerRow.map((cell, index) => (
              <td
                key={index}
                className={`border border-gray-400 px-2.5 py-2 tabular-nums ${alignClass(index)}`}
              >
                {cell}
              </td>
            ))}
          </tr>
        </tfoot>
      ) : null}
    </table>
  );
}
