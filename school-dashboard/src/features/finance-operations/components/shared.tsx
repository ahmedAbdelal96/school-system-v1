'use client';

import { useLocale, useTranslations } from 'next-intl';
import { AlertCircle, Inbox, Loader2, RotateCcw } from 'lucide-react';
import Button from '@/components/ui/button/Button';
import DatePicker from '@/components/ui/date-picker';
import { formatCurrencyAmount } from '@/lib/utils/currency';
import type { MoneyValue, SalaryLine } from '@/types/finance-operations';

export const PAYMENT_METHODS = ['CASH', 'BANK_TRANSFER', 'CARD', 'ONLINE'] as const;

/** Extract the backend error message verbatim (Arabic from API when present). */
export function apiErrorMessage(error: unknown): string | undefined {
  if (typeof error === 'object' && error !== null && 'response' in error) {
    const response = (error as { response?: { data?: { message?: string | string[] } } })
      .response;
    const message = response?.data?.message;
    if (Array.isArray(message)) return message.join(' ');
    if (typeof message === 'string' && message.trim()) return message;
  }
  if (error instanceof Error && error.message) return error.message;
  return undefined;
}

export function toNumber(value: MoneyValue | SalaryLine[] | null | undefined): number {
  if (Array.isArray(value)) {
    return value.reduce((sum, line) => sum + (Number(line.amount) || 0), 0);
  }
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function useMoney(currency?: string) {
  const locale = useLocale();
  return (value: MoneyValue | SalaryLine[] | null | undefined, overrideCurrency?: string) =>
    formatCurrencyAmount(toNumber(value), overrideCurrency ?? currency ?? '', locale);
}

export function useNumberFormat() {
  const locale = useLocale();
  return (value: number) =>
    new Intl.NumberFormat(locale === 'ar' ? 'ar-EG' : 'en-US').format(value);
}

export function todayISO(): string {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}

export function monthRange(offsetMonths = 0): { from: string; to: string } {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth() + offsetMonths, 1);
  const end = new Date(now.getFullYear(), now.getMonth() + offsetMonths + 1, 0);
  const iso = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  return { from: iso(start), to: iso(end) };
}

export function yearRange(): { from: string; to: string } {
  const year = new Date().getFullYear();
  return { from: `${year}-01-01`, to: `${year}-12-31` };
}

export function formatDate(value?: string | null): string {
  if (!value) return '—';
  return value.slice(0, 10);
}

const STATUS_STYLES: Record<string, string> = {
  PENDING: 'bg-warning-50 text-warning-700 dark:bg-warning-500/15 dark:text-warning-400',
  PENDING_APPROVAL: 'bg-warning-50 text-warning-700 dark:bg-warning-500/15 dark:text-warning-400',
  DRAFT: 'bg-surface-tertiary text-text-secondary',
  GENERATED: 'bg-blue-light-50 text-blue-light-700 dark:bg-blue-light-500/15 dark:text-blue-light-400',
  ORDERED: 'bg-blue-light-50 text-blue-light-700 dark:bg-blue-light-500/15 dark:text-blue-light-400',
  APPROVED: 'bg-success-50 text-success-700 dark:bg-success-500/15 dark:text-success-400',
  RECEIVED: 'bg-success-50 text-success-700 dark:bg-success-500/15 dark:text-success-400',
  PAID: 'bg-success-50 text-success-700 dark:bg-success-500/15 dark:text-success-400',
  COMPLETED: 'bg-success-50 text-success-700 dark:bg-success-500/15 dark:text-success-400',
  RECORDED: 'bg-surface-tertiary text-text-secondary',
  REJECTED: 'bg-error-50 text-error-700 dark:bg-error-500/15 dark:text-error-400',
  CANCELLED: 'bg-error-50 text-error-700 dark:bg-error-500/15 dark:text-error-400',
  POSTED: 'bg-success-50 text-success-700 dark:bg-success-500/15 dark:text-success-400',
  PARTIALLY_PAID: 'bg-warning-50 text-warning-700 dark:bg-warning-500/15 dark:text-warning-400',
  RETURNED: 'bg-error-50 text-error-700 dark:bg-error-500/15 dark:text-error-400',
  REVERSED: 'bg-error-50 text-error-700 dark:bg-error-500/15 dark:text-error-400',
};

export function StatusBadge({ status, label }: { status: string; label: string }) {
  const style = STATUS_STYLES[status?.toUpperCase()] ?? STATUS_STYLES.RECORDED;
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium ${style}`}>
      {label}
    </span>
  );
}

export function useStatusLabel(namespace: 'expenses' | 'purchases' | 'payroll') {
  const t = useTranslations(`financeOperations.${namespace}`);
  return (status: string) => {
    const key = `statuses.${status?.toUpperCase()}`;
    return t.has(key) ? t(key) : status;
  };
}

export function usePaymentMethodLabel() {
  const t = useTranslations('financeOperations.common');
  return (method?: string | null) => {
    if (!method) return '—';
    const key = `paymentMethods.${method.toUpperCase()}`;
    return t.has(key) ? t(key) : method;
  };
}

export function PageHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div>
        <h1 className="text-2xl font-bold text-text-primary">{title}</h1>
        <p className="mt-1 text-sm text-text-secondary">{subtitle}</p>
      </div>
      {action}
    </div>
  );
}

export function StatCard({ label, value, tone }: { label: string; value: string; tone?: 'warning' | 'success' | 'error' }) {
  const toneClass =
    tone === 'warning'
      ? 'text-warning-700 dark:text-warning-400'
      : tone === 'success'
        ? 'text-success-700 dark:text-success-400'
        : tone === 'error'
          ? 'text-error-700 dark:text-error-400'
          : 'text-text-primary';
  return (
    <div className="rounded-2xl border border-border-light bg-surface-primary p-5">
      <p className="text-sm text-text-secondary">{label}</p>
      <p className={`mt-2 text-xl font-semibold ${toneClass}`}>{value}</p>
    </div>
  );
}

export function LoadingState() {
  const t = useTranslations('financeOperations.common');
  return (
    <div className="flex items-center justify-center gap-3 rounded-2xl border border-border-light bg-surface-primary p-10 text-sm text-text-secondary">
      <Loader2 className="h-5 w-5 animate-spin" aria-hidden />
      {t('loading')}
    </div>
  );
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const t = useTranslations('financeOperations.common');
  return (
    <div className="rounded-2xl border border-error-500 bg-error-50 p-6 dark:border-error-500/30 dark:bg-error-500/15">
      <div className="flex items-start gap-3">
        <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-error-500" aria-hidden />
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-text-primary">{t('errorTitle')}</p>
          <p className="mt-1 break-words text-sm text-text-secondary">
            {apiErrorMessage(error) ?? t('errorTitle')}
          </p>
          <Button variant="outline" size="sm" className="mt-4" onClick={onRetry} startIcon={<RotateCcw className="h-4 w-4" />}>
            {t('retry')}
          </Button>
        </div>
      </div>
    </div>
  );
}

export function EmptyState({ title, hint, action }: { title: string; hint: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-border-light bg-surface-primary p-10 text-center">
      <Inbox className="h-8 w-8 text-text-secondary" aria-hidden />
      <p className="font-semibold text-text-primary">{title}</p>
      <p className="text-sm text-text-secondary">{hint}</p>
      {action ? <div className="mt-3">{action}</div> : null}
    </div>
  );
}

export function PeriodFilter({
  from,
  to,
  onChange,
  children,
}: {
  from: string;
  to: string;
  onChange: (range: { from: string; to: string }) => void;
  children?: React.ReactNode;
}) {
  const t = useTranslations('financeOperations.common');
  const presets = [
    { label: t('thisMonth'), range: monthRange(0) },
    { label: t('lastMonth'), range: monthRange(-1) },
    { label: t('thisYear'), range: yearRange() },
  ];
  return (
    <section className="flex flex-wrap items-end gap-4 rounded-2xl border border-border-light bg-surface-primary p-5">
      <div className="flex flex-wrap gap-2">
        {presets.map((preset) => {
          const active = preset.range.from === from && preset.range.to === to;
          return (
            <Button
              key={preset.label}
              size="sm"
              variant={active ? 'primary' : 'outline'}
              onClick={() => onChange(preset.range)}
            >
              {preset.label}
            </Button>
          );
        })}
      </div>
      <label className="space-y-1.5 text-sm">
        <span className="form-label">{t('from')}</span>
        <DatePicker value={from} onChange={(value) => onChange({ from: value, to })} />
      </label>
      <label className="space-y-1.5 text-sm">
        <span className="form-label">{t('to')}</span>
        <DatePicker value={to} onChange={(value) => onChange({ from, to: value })} />
      </label>
      {children}
    </section>
  );
}

export const tableWrapClass =
  'overflow-x-auto rounded-2xl border border-border-light bg-surface-primary';
export const thClass =
  'px-4 py-3 text-start text-xs font-semibold uppercase tracking-wide text-text-secondary';
export const tdClass = 'px-4 py-3 text-sm text-text-primary';
