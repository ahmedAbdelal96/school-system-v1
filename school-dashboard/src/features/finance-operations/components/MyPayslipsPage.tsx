'use client';

import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { financeOperationsApi } from '@/lib/api/finance-operations';
import { PrintButton, PrintTable } from '@/features/printing';
import type { Payslip } from '@/types/finance-operations';
import {
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
  StatusBadge,
  formatDate,
  useMoney,
  useNumberFormat,
  useStatusLabel,
} from './shared';

export default function MyPayslipsPage() {
  const t = useTranslations('financeOperations.payslips');
  const tp = useTranslations('financeOperations.payroll');
  const tc = useTranslations('financeOperations.common');
  const statusLabel = useStatusLabel('payroll');
  const formatNumber = useNumberFormat();
  const months = tp.raw('months') as string[];

  const payslipsQuery = useQuery({
    queryKey: ['finance-my-payslips'],
    queryFn: () => financeOperationsApi.listMyPayslips().then((r) => r.data.items ?? []),
  });
  const items = useMemo(() => payslipsQuery.data ?? [], [payslipsQuery.data]);
  const money = useMoney(items.find((i) => i.currency)?.currency);

  const rows = (payslip: Payslip) => [
    { label: tp('baseSalary'), value: money(payslip.baseSalary, payslip.currency) },
    { label: tp('allowances'), value: money(payslip.allowances, payslip.currency) },
    { label: tp('deductions'), value: money(payslip.deductions, payslip.currency) },
    { label: tp('absenceDeduction'), value: money(payslip.absenceDeduction, payslip.currency) },
  ];

  return (
    <div className="space-y-6">
      <PageHeader title={t('title')} subtitle={t('subtitle')} />

      {payslipsQuery.isLoading ? (
        <LoadingState />
      ) : payslipsQuery.error ? (
        <ErrorState error={payslipsQuery.error} onRetry={() => payslipsQuery.refetch()} />
      ) : items.length === 0 ? (
        <EmptyState title={t('emptyTitle')} hint={t('emptyHint')} />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {items.map((payslip) => (
            <article
              key={payslip.id}
              className="rounded-2xl border border-border-light bg-surface-primary p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-lg font-bold text-text-primary">
                  {t('title')} — {months[payslip.month - 1] ?? payslip.month}{' '}
                  {formatNumber(payslip.year)}
                </h2>
                <StatusBadge status={payslip.status} label={statusLabel(payslip.status)} />
              </div>
              {payslip.employeeName ? (
                <p className="mt-1 text-sm text-text-secondary">
                  {tp('employee')}: {payslip.employeeName}
                </p>
              ) : null}
              {payslip.paidAt ? (
                <p className="mt-1 text-sm text-text-secondary">
                  {tc('date')}: {formatDate(payslip.paidAt)}
                </p>
              ) : null}
              <dl className="mt-4 space-y-2 text-sm">
                {rows(payslip).map((row) => (
                  <div key={row.label} className="flex items-center justify-between gap-3">
                    <dt className="text-text-secondary">{row.label}</dt>
                    <dd className="font-medium text-text-primary">{row.value}</dd>
                  </div>
                ))}
                <div className="flex items-center justify-between gap-3 border-t border-border-light pt-3">
                  <dt className="font-semibold text-text-primary">{tp('netPay')}</dt>
                  <dd className="text-lg font-bold text-text-primary">
                    {money(payslip.netPay, payslip.currency)}
                  </dd>
                </div>
              </dl>
              <div className="mt-4 flex justify-end">
                <PrintButton
                  size="sm"
                  label={t('printPayslip')}
                  title={`${t('title')} — ${months[payslip.month - 1] ?? payslip.month} ${formatNumber(payslip.year)}`}
                  contextLines={[
                    payslip.employeeName
                      ? `${tp('employee')}: ${payslip.employeeName}`
                      : '',
                    payslip.paidAt ? `${tc('date')}: ${formatDate(payslip.paidAt)}` : '',
                  ]}
                  overview={[
                    { label: tp('netPay'), value: money(payslip.netPay, payslip.currency) },
                  ]}
                  documentType="payslip"
                  referenceId={payslip.id}
                  sensitive
                  defaultPaper="A5"
                  content={
                    <PrintTable
                      headers={['', '']}
                      align={['start', 'end']}
                      rows={rows(payslip).map((row) => [
                        <span key="label" className="text-gray-600">
                          {row.label}
                        </span>,
                        <span key="value" className="font-bold">
                          {row.value}
                        </span>,
                      ])}
                      footerRow={[
                        tp('netPay'),
                        money(payslip.netPay, payslip.currency),
                      ]}
                    />
                  }
                />
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
