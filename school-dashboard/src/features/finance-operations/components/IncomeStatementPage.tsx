'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useLocale, useTranslations } from 'next-intl';
import { Download } from 'lucide-react';
import { toast } from 'sonner';
import Alert from '@/components/ui/alert/Alert';
import Button from '@/components/ui/button/Button';
import { financeOperationsApi } from '@/lib/api/finance-operations';
import { PrintButton, PrintTable } from '@/features/printing';
import type { CategoryTotal, MoneyValue } from '@/types/finance-operations';
import {
  ErrorState,
  LoadingState,
  PageHeader,
  PeriodFilter,
  StatCard,
  apiErrorMessage,
  monthRange,
  tableWrapClass,
  tdClass,
  thClass,
  toNumber,
  useMoney,
  useNumberFormat,
} from './shared';

type CategoryRow = { label: string; total: number };

function categoryRows(
  byCategory: CategoryTotal[] | Record<string, MoneyValue> | undefined,
  locale: string,
): CategoryRow[] {
  if (!byCategory) return [];
  if (Array.isArray(byCategory)) {
    return byCategory.map((row) => ({
      label:
        (locale === 'ar' ? row.labelAr : undefined) ??
        row.label ??
        row.labelAr ??
        row.category ??
        row.key ??
        '—',
      total: toNumber(row.total ?? row.amount),
    }));
  }
  return Object.entries(byCategory).map(([label, total]) => ({
    label,
    total: toNumber(total),
  }));
}

export default function IncomeStatementPage() {
  const t = useTranslations('financeOperations.incomeStatement');
  const tc = useTranslations('financeOperations.common');
  const locale = useLocale();
  const formatNumber = useNumberFormat();
  const [range, setRange] = useState(monthRange(0));
  const [exporting, setExporting] = useState(false);

  const statementQuery = useQuery({
    queryKey: ['finance-income-statement', range.from, range.to],
    queryFn: () =>
      financeOperationsApi
        .getIncomeStatement({ from: range.from, to: range.to })
        .then((r) => r.data),
  });
  const statement = statementQuery.data;
  const money = useMoney(statement?.currency);

  const cashBasis = statement?.cashBasis;
  const accrualBasis = statement?.accrualBasis;
  const revenueRows = categoryRows(cashBasis?.revenue.byCategory ?? statement?.revenue.byCategory, locale);
  const expenseRows = categoryRows(cashBasis?.expenses.byCategory ?? statement?.expenses.byCategory, locale);
  const netProfit = toNumber(cashBasis?.net ?? statement?.netProfit);
  const accrualNet = toNumber(accrualBasis?.net);
  const cashLabel = locale === 'ar' && cashBasis?.labelAr ? cashBasis.labelAr : t('cashBasis');
  const accrualLabel =
    locale === 'ar' && accrualBasis?.labelAr ? accrualBasis.labelAr : t('accrualBasis');
  const skipped =
    statement?.ledger?.skippedPostingsCount ??
    statement?.ledger?.skippedPostings?.length ??
    0;

  const exportExcel = async () => {
    if (!statement) return;
    setExporting(true);
    try {
      const XLSX = await import('xlsx');
      const rows: (string | number)[][] = [
        [t('title'), `${range.from} — ${range.to}`],
        ...(statement.currency ? [[tc('currency'), statement.currency]] : []),
        [],
        [cashLabel, netProfit],
        [t('revenue'), toNumber(statement.revenue.total)],
        ...revenueRows.map((row) => [`  ${row.label}`, row.total]),
        [t('expenses'), toNumber(statement.expenses.total)],
        ...expenseRows.map((row) => [`  ${row.label}`, row.total]),
        [t('payrollPaid'), toNumber(statement.payroll.total)],
        [t('supplierPayments'), toNumber(statement.purchases.total)],
        [],
        [accrualLabel, accrualNet],
        [t('accrualRevenue'), toNumber(accrualBasis?.revenue.total)],
        [t('accrualExpenses'), toNumber(accrualBasis?.expenses.total)],
        [],
        [t('ledgerPosted'), statement.ledger?.postedJournals ?? 0],
        [t('skippedTitle'), skipped],
      ];
      const sheet = XLSX.utils.aoa_to_sheet(rows);
      sheet['!cols'] = [{ wch: 42 }, { wch: 20 }];
      const book = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(book, sheet, t('sheetName'));
      XLSX.writeFile(book, `income-statement-${range.from}-${range.to}.xlsx`);
      toast.success(t('exported'));
    } catch (error) {
      toast.error(apiErrorMessage(error) ?? tc('errorTitle'));
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('title')}
        subtitle={t('subtitle')}
        action={
          <div className="flex flex-wrap gap-2">
            <PrintButton
              title={t('title')}
              contextLines={[`${range.from} — ${range.to}`]}
              overview={
                statement
                  ? [
                      { label: cashLabel, value: money(netProfit) },
                      { label: accrualLabel, value: money(accrualNet) },
                      { label: t('revenue'), value: money(statement.revenue.total) },
                      { label: t('expenses'), value: money(statement.expenses.total) },
                    ]
                  : []
              }
              documentType="income-statement"
              disabled={!statement}
              content={
                statement ? (
                  <PrintTable
                    headers={[t('category'), tc('amount')]}
                    align={['start', 'end']}
                    rows={[
                      [
                        <span key="r" className="font-extrabold">{t('revenue')}</span>,
                        <span key="rv" className="font-extrabold">
                          {money(statement.revenue.total)}
                        </span>,
                      ],
                      ...revenueRows.map((row) => [`— ${row.label}`, money(row.total)]),
                      [
                        <span key="e" className="font-extrabold">{t('expenses')}</span>,
                        <span key="ev" className="font-extrabold">
                          {money(statement.expenses.total)}
                        </span>,
                      ],
                      ...expenseRows.map((row) => [`— ${row.label}`, money(row.total)]),
                      [t('payrollPaid'), money(statement.payroll.total)],
                      [t('supplierPayments'), money(statement.purchases.total)],
                      [cashLabel, money(netProfit)],
                      [t('accrualRevenue'), money(accrualBasis?.revenue.total)],
                      [t('accrualExpenses'), money(accrualBasis?.expenses.total)],
                    ]}
                    footerRow={[accrualLabel, money(accrualNet)]}
                  />
                ) : null
              }
            />
            <Button
              onClick={exportExcel}
              disabled={!statement}
              isLoading={exporting}
              startIcon={<Download className="h-4 w-4" />}
            >
              {tc('exportExcel')}
            </Button>
          </div>
        }
      />
      <PeriodFilter from={range.from} to={range.to} onChange={setRange} />

      {statementQuery.isLoading ? (
        <LoadingState />
      ) : statementQuery.error ? (
        <ErrorState error={statementQuery.error} onRetry={() => statementQuery.refetch()} />
      ) : statement ? (
        <>
          {skipped > 0 ? (
            <Alert
              variant="warning"
              title={t('skippedTitle')}
              message={t('skippedMessage', { count: formatNumber(skipped) })}
            />
          ) : null}

          <div className="grid gap-4 lg:grid-cols-2">
            <section className="space-y-3 rounded-2xl border border-border-light bg-surface-primary p-5">
              <div>
                <h2 className="text-base font-semibold text-text-primary">{cashLabel}</h2>
                <p className="mt-1 text-sm text-text-secondary">{t('cashBasisHint')}</p>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <StatCard label={t('revenue')} value={money(statement.revenue.total)} tone="success" />
                <StatCard label={t('expenses')} value={money(statement.expenses.total)} tone="error" />
                <StatCard label={t('payrollPaid')} value={money(statement.payroll.total)} />
                <StatCard label={t('supplierPayments')} value={money(statement.purchases.total)} />
              </div>
              <StatCard
                label={cashLabel}
                value={money(netProfit)}
                tone={netProfit >= 0 ? 'success' : 'error'}
              />
            </section>
            <section className="space-y-3 rounded-2xl border border-border-light bg-surface-primary p-5">
              <div>
                <h2 className="text-base font-semibold text-text-primary">{accrualLabel}</h2>
                <p className="mt-1 text-sm text-text-secondary">{t('accrualBasisHint')}</p>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <StatCard
                  label={t('accrualRevenue')}
                  value={money(accrualBasis?.revenue.total)}
                  tone="success"
                />
                <StatCard
                  label={t('accrualExpenses')}
                  value={money(accrualBasis?.expenses.total)}
                  tone="error"
                />
              </div>
              <StatCard
                label={accrualLabel}
                value={money(accrualNet)}
                tone={accrualNet >= 0 ? 'success' : 'error'}
              />
            </section>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <CategoryTable
              title={`${t('revenue')} — ${t('byCategory')}`}
              rows={revenueRows}
              total={toNumber(statement.revenue.total)}
              money={money}
            />
            <CategoryTable
              title={`${t('expenses')} — ${t('byCategory')}`}
              rows={expenseRows}
              total={toNumber(statement.expenses.total)}
              money={money}
            />
          </div>

          <p className="text-sm text-text-secondary">
            {t('ledgerPosted')}: {formatNumber(statement.ledger?.postedJournals ?? 0)}
            {statement.currency ? ` · ${tc('currency')}: ${statement.currency}` : ''}
          </p>
        </>
      ) : null}
    </div>
  );
}

function CategoryTable({
  title,
  rows,
  total,
  money,
}: {
  title: string;
  rows: CategoryRow[];
  total: number;
  money: (value: MoneyValue) => string;
}) {
  const t = useTranslations('financeOperations.incomeStatement');
  const tc = useTranslations('financeOperations.common');
  return (
    <section className={tableWrapClass}>
      <h2 className="border-b border-border-light px-4 py-3 text-base font-semibold text-text-primary">
        {title}
      </h2>
      <table className="w-full">
        <thead>
          <tr className="border-b border-border-light">
            <th className={thClass}>{t('category')}</th>
            <th className={thClass}>{tc('amount')}</th>
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td className={`${tdClass} text-text-secondary`} colSpan={2}>
                {tc('empty')}
              </td>
            </tr>
          ) : (
            rows.map((row) => (
              <tr key={row.label} className="border-b border-border-light last:border-0">
                <td className={tdClass}>{row.label}</td>
                <td className={tdClass}>{money(row.total)}</td>
              </tr>
            ))
          )}
          <tr className="bg-surface-tertiary">
            <td className={`${tdClass} font-semibold`}>{tc('total')}</td>
            <td className={`${tdClass} font-semibold`}>{money(total)}</td>
          </tr>
        </tbody>
      </table>
    </section>
  );
}
