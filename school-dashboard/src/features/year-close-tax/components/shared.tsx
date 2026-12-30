'use client';

/**
 * Shared building blocks for the year-close / country-template /
 * tax screens: one card surface, one field, honest loading / empty /
 * error / forbidden states, and labelled-value rows for the parts of
 * the backend contract whose inner shape is not specified yet.
 */
import type { ReactNode } from 'react';
import { AlertTriangle, Inbox, Loader2, Lock } from 'lucide-react';
import Button from '@/components/ui/button/Button';
import type { LabelledValue } from '@/lib/api/year-close-tax';

export const cardClass =
  'rounded-2xl border border-border-light bg-surface-primary p-4 shadow-theme-sm sm:p-5';

export function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <label className="block space-y-1.5">
      <span className="form-label">{label}</span>
      {children}
      {hint ? <span className="block text-xs text-text-muted">{hint}</span> : null}
    </label>
  );
}

export function LoadingCard({ label }: { label: string }) {
  return (
    <div
      className={`${cardClass} flex flex-col items-center gap-3 p-16`}
      role="status"
      aria-live="polite"
    >
      <Loader2 className="h-8 w-8 animate-spin text-primary" aria-hidden />
      <p className="text-sm text-text-secondary">{label}</p>
    </div>
  );
}

export function ErrorCard({
  title,
  body,
  retryLabel,
  onRetry,
  forbidden = false,
}: {
  title: string;
  body: string;
  retryLabel?: string;
  onRetry?: () => void;
  forbidden?: boolean;
}) {
  return (
    <div className={`${cardClass} flex flex-col items-center gap-3 p-12 text-center`}>
      {forbidden ? (
        <Lock className="h-10 w-10 text-text-muted" aria-hidden />
      ) : (
        <AlertTriangle className="h-10 w-10 text-error-600" aria-hidden />
      )}
      <p className="text-base font-bold text-text-primary">{title}</p>
      <p className="max-w-md text-sm text-text-secondary">{body}</p>
      {!forbidden && onRetry && retryLabel ? (
        <Button variant="outline" onClick={onRetry}>
          {retryLabel}
        </Button>
      ) : null}
    </div>
  );
}

export function EmptyCard({
  title,
  body,
  action,
}: {
  title: string;
  body?: string;
  action?: ReactNode;
}) {
  return (
    <div className={`${cardClass} flex flex-col items-center gap-3 p-12 text-center`}>
      <Inbox className="h-10 w-10 text-text-muted" aria-hidden />
      <p className="text-base font-bold text-text-primary">{title}</p>
      {body ? <p className="max-w-md text-sm text-text-secondary">{body}</p> : null}
      {action}
    </div>
  );
}

/** Computed overview strip: numbers the screen itself calculated. */
export function OverviewStrip({
  items,
}: {
  items: Array<{ label: string; value: string; tone?: 'ok' | 'warn' | 'block' }>;
}) {
  const toneClass = {
    ok: 'border-success-300 bg-success-50 text-success-800 dark:border-success-700 dark:bg-success-950 dark:text-success-100',
    warn: 'border-warning-300 bg-warning-50 text-warning-800 dark:border-warning-700 dark:bg-warning-950 dark:text-warning-100',
    block:
      'border-error-300 bg-error-50 text-error-800 dark:border-error-700 dark:bg-error-950 dark:text-error-100',
  } as const;
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {items.map((item) => (
        <div
          key={item.label}
          className={`rounded-2xl border p-4 ${
            item.tone
              ? toneClass[item.tone]
              : 'border-border-light bg-surface-primary text-text-primary'
          }`}
        >
          <p className="text-xs font-medium opacity-80">{item.label}</p>
          <p className="mt-1 text-2xl font-extrabold tabular-nums">{item.value}</p>
        </div>
      ))}
    </div>
  );
}

/**
 * Rows for an unspecified-shape response (close record, apply result,
 * invoice party). Known keys get their translated label; unknown keys
 * are humanized, never hidden and never invented.
 */
export function LabelledRows({
  rows,
  labelFor,
  countLabel,
}: {
  rows: LabelledValue[];
  labelFor: (key: string) => string;
  countLabel: (count: number) => string;
}) {
  return (
    <dl className="divide-y divide-border-light">
      {rows.map((row, index) => (
        <div
          key={`${row.key}-${index}`}
          className="flex items-center justify-between gap-4 py-2.5"
        >
          <dt className="text-sm text-text-secondary">{labelFor(row.key)}</dt>
          <dd className="text-sm font-semibold tabular-nums text-text-primary">
            {row.count !== undefined ? countLabel(row.count) : row.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function humanizeKey(key: string): string {
  const last = key.split('.').pop() ?? key;
  return last
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .trim();
}

export function formatNumber(locale: string, value: number | null): string {
  if (value == null) return '—';
  return new Intl.NumberFormat(locale.startsWith('ar') ? 'ar-EG' : 'en-GB', {
    maximumFractionDigits: 2,
  }).format(value);
}

export function formatMoney(
  locale: string,
  value: number | null,
  currency: string,
): string {
  if (value == null) return '—';
  const number = formatNumber(locale, value);
  return currency ? `${number} ${currency}` : number;
}

export function formatDateTime(locale: string, iso: string): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString(locale.startsWith('ar') ? 'ar-EG' : 'en-GB', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

/** yyyy-mm-dd for <input type="date">, local time (no UTC day shift). */
export function toDateInput(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function shiftDateInput(iso: string, years: number): string {
  const date = new Date(`${iso.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(date.getTime())) return iso.slice(0, 10);
  date.setFullYear(date.getFullYear() + years);
  return toDateInput(date);
}
