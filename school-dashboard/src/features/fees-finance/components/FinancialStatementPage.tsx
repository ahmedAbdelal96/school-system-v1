'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import Alert from '@/components/ui/alert/Alert';
import DatePicker from '@/components/ui/date-picker';
import { financeFoundationApi } from '@/lib/api/finance-foundation';
import { formatCurrencyAmount } from '@/lib/utils/currency';
import type { BalanceSheetReport, ProfitAndLossReport } from '@/types/finance-foundation';

type StatementKind = 'profitAndLoss' | 'balanceSheet';

export default function FinancialStatementPage({ kind }: { kind: StatementKind }) {
  const t = useTranslations('financeFoundation');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const query = useQuery<ProfitAndLossReport | BalanceSheetReport>({
    queryKey: ['finance-foundation', kind, date],
    queryFn: () => kind === 'profitAndLoss' ? financeFoundationApi.getProfitAndLoss({ dateTo: date }).then((response) => response.data) : financeFoundationApi.getBalanceSheet({ dateTo: date }).then((response) => response.data),
  });
  const format = (value: number, currency: string) => formatCurrencyAmount(value, currency, 'en');

  if (query.isLoading) return <p className='text-sm text-text-secondary'>{t('reports.loading')}</p>;
  if (query.error) return <Alert variant='error' title={t('reports.errorTitle')} message={t('reports.errorMessage')} />;
  const report = query.data;
  if (!report) return <p className='text-sm text-text-secondary'>{t('reports.empty')}</p>;
  const isProfitAndLoss = kind === 'profitAndLoss';
  const currency = report.currency;
  const rows = report.rows;
  const profitAndLoss = isProfitAndLoss ? report as ProfitAndLossReport : null;
  const balanceSheet = !isProfitAndLoss ? report as BalanceSheetReport : null;
  const totals = profitAndLoss ? [{ label: t('reports.revenue'), value: profitAndLoss.revenue }, { label: t('reports.expenses'), value: profitAndLoss.expenses }, { label: t('reports.netProfitLoss'), value: profitAndLoss.netProfitLoss }] : [{ label: t('reports.assets'), value: balanceSheet?.assets ?? 0 }, { label: t('reports.liabilities'), value: balanceSheet?.liabilities ?? 0 }, { label: t('reports.totalEquity'), value: balanceSheet?.totalEquity ?? 0 }];
  const balanced = profitAndLoss ? profitAndLoss.balancedTrialBalance : balanceSheet?.balanced ?? false;

  return <div className='space-y-6'>
    <div><h1 className='text-2xl font-bold text-text-primary'>{isProfitAndLoss ? t('reports.profitAndLossTitle') : t('reports.balanceSheetTitle')}</h1><p className='mt-1 text-sm text-text-secondary'>{isProfitAndLoss ? t('reports.profitAndLossDescription') : t('reports.balanceSheetDescription')}</p></div>
    <section className='flex flex-wrap items-end gap-4 rounded-2xl border border-border-light bg-surface-primary p-5'><label className='space-y-1.5 text-sm'><span className='form-label'>{isProfitAndLoss ? t('reports.toDate') : t('reports.asOfDate')}</span><DatePicker value={date} onChange={setDate} /></label><div className='rounded-xl border border-border-light bg-surface-tertiary px-4 py-3 text-sm'><span className='text-text-secondary'>{t('opening.currency')}</span><strong className='ms-2 text-text-primary'>{currency}</strong></div></section>
    {!balanced ? <Alert variant='error' title={t('reports.integrityTitle')} message={t('reports.integrityMessage')} /> : null}
    <div className='grid gap-4 md:grid-cols-3'>{totals.map((total) => <div key={total.label} className='rounded-2xl border border-border-light bg-surface-primary p-5'><p className='text-sm text-text-secondary'>{total.label}</p><p className='mt-2 text-xl font-semibold text-text-primary'>{format(total.value, currency)}</p></div>)}</div>
    <section className='rounded-2xl border border-border-light bg-surface-primary p-5'><h2 className='mb-4 text-lg font-semibold text-text-primary'>{t('reports.accountBreakdown')}</h2>{rows.length ? <div className='space-y-2'>{rows.map((row) => <div key={row.accountId} className='flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border-light p-3 text-sm'><span><strong>{row.code}</strong> · {row.name}</span><span className='text-text-secondary'>{format(row.balance, currency)}</span></div>)}</div> : <p className='text-sm text-text-secondary'>{t('reports.noRows')}</p>}</section>
    {balanceSheet ? <p className='text-sm text-text-secondary'>{t('reports.equation', { assets: format(balanceSheet.assets, currency), liabilities: format(balanceSheet.liabilities, currency), equity: format(balanceSheet.totalEquity, currency), difference: format(balanceSheet.difference, currency) })}</p> : null}
  </div>;
}
