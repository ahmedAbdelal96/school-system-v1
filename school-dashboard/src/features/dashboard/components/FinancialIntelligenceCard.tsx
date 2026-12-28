'use client';

import React from 'react';
import { useTranslations } from 'next-intl';
import { CreditCard, TrendingUp, ShieldCheck, AlertCircle, Clock } from 'lucide-react';
import {
  IntelligenceCard,
  AgingBuckets,
} from '@/components/dashboard/IntelligenceCard';
import type {
  ExecutiveFinancialIntelligence,
  ExecutiveKpiFinance,
} from '@/types/dashboard';

interface FinancialIntelligenceCardProps {
  financial?: ExecutiveFinancialIntelligence;
  financeKpi?: ExecutiveKpiFinance;
  isLoading?: boolean;
}

export function FinancialIntelligenceCard({
  financial,
  financeKpi,
  isLoading,
}: FinancialIntelligenceCardProps) {
  const t = useTranslations('dashboard');

  if (isLoading || !financial || !financeKpi) {
    return (
      <IntelligenceCard
        title={t('executive.financial.title')}
        subtitle={t('executive.financial.subtitle')}
        isLoading
      />
    );
  }

  const { overdueAging, billedVsCollectedMonthly, dayCloseStatus } = financial;
  const currency = financeKpi.currency;

  const agingBucketItems = [
    {
      label: t('executive.financial.under30Days'),
      amount: overdueAging.under30Days,
      currency,
      colorClass: 'text-amber-600 dark:text-amber-400',
    },
    {
      label: t('executive.financial.between30And60'),
      amount: overdueAging.between30And60Days,
      currency,
      colorClass: 'text-orange-600 dark:text-orange-400',
    },
    {
      label: t('executive.financial.over60Days'),
      amount: overdueAging.over60Days,
      currency,
      colorClass: 'text-rose-600 dark:text-rose-400',
    },
  ];

  return (
    <IntelligenceCard
      title={t('executive.financial.title')}
      subtitle={t('executive.financial.subtitle')}
      icon={<CreditCard className="h-4 w-4" />}
      iconBg="bg-amber-500/10"
      iconColor="text-amber-600 dark:text-amber-400"
      actionHref="/admin/fees/invoices"
      actionLabel={t('executive.financial.viewLedger')}
      isMasked={financeKpi.isMasked}
      maskedNotice={t('executive.financial.maskedNotice')}
    >
      {/* Summary Row */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        <div className="p-3 rounded-xl bg-surface-secondary border border-border-light">
          <p className="text-theme-xs text-text-muted">
            {t('executive.financial.totalBilled')}
          </p>
          <p className="text-base font-extrabold text-text-primary mt-0.5">
            {financeKpi.totalBilled.toLocaleString()} {currency}
          </p>
        </div>
        <div className="p-3 rounded-xl bg-surface-secondary border border-border-light">
          <p className="text-theme-xs text-text-muted">
            {t('executive.financial.collected')}
          </p>
          <p className="text-base font-extrabold text-emerald-600 mt-0.5">
            {financeKpi.totalCollected.toLocaleString()} {currency}
          </p>
        </div>
        <div className="p-3 rounded-xl bg-surface-secondary border border-border-light col-span-2 sm:col-span-1">
          <p className="text-theme-xs text-text-muted">
            {t('executive.financial.outstanding')}
          </p>
          <p className="text-base font-extrabold text-rose-600 mt-0.5">
            {financeKpi.outstandingBalance.toLocaleString()} {currency}
          </p>
        </div>
      </div>

      {/* Overdue Aging Buckets */}
      <div className="space-y-2.5">
        <span className="text-xs font-bold text-text-secondary">
          {t('executive.financial.overdueAging')}
        </span>
        <AgingBuckets buckets={agingBucketItems} />
      </div>

      {/* Monthly Invoiced vs Collected Velocity */}
      <div className="space-y-2 pt-1">
        <div className="flex items-center justify-between text-xs">
          <span className="font-bold text-text-secondary flex items-center gap-1.5">
            <TrendingUp className="h-3.5 w-3.5 text-amber-600" />
            {t('executive.financial.collectionVelocity')}
          </span>
          <span className="text-theme-xs text-text-muted font-semibold">
            {financeKpi.collectionRate === null ? '—' : `${financeKpi.collectionRate.toFixed(1)}%`} {t('stats.collectionRate')}
          </span>
        </div>

        <div className="space-y-2">
          {billedVsCollectedMonthly.length === 0 && <p className="text-xs text-text-muted">{t('executive.financial.noMonthlyInvoices')}</p>}
          {billedVsCollectedMonthly.map((item, idx) => {
            const pct = item.collectionRate;
            return (
              <div key={idx} className="space-y-1">
                <div className="flex items-center justify-between text-theme-xs">
                  <span className="font-semibold text-text-primary">
                    {item.month}
                  </span>
                  <span className="text-text-muted">
                    {item.collected.toLocaleString()} / {item.billed.toLocaleString()} {currency} ({pct === null ? '—' : `${pct}%`})
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-surface-secondary overflow-hidden">
                  <div
                    className="h-full rounded-full bg-emerald-500 transition-all duration-500"
                    style={{ width: `${pct === null ? 0 : Math.min(100, Math.max(0, pct))}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Day-Close Status Banner */}
      <div className="pt-2 border-t border-border-light flex items-center justify-between text-xs">
        <span className="text-text-muted">
          {t('executive.financial.dayClose')}:
        </span>
        {dayCloseStatus === null ? (
          <span className="text-text-muted">{t('executive.financial.dayCloseUnavailable')}</span>
        ) : dayCloseStatus === 'RECONCILED' ? (
          <span className="inline-flex items-center gap-1 text-emerald-600 font-bold">
            <ShieldCheck className="h-3.5 w-3.5" />
            {t('executive.financial.reconciled')}
          </span>
        ) : dayCloseStatus === 'DISCREPANCY' ? (
          <span className="inline-flex items-center gap-1 text-rose-600 font-bold">
            <AlertCircle className="h-3.5 w-3.5" />
            {t('executive.financial.discrepancy')}
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 text-amber-600 font-bold">
            <Clock className="h-3.5 w-3.5" />
            {t('executive.financial.pending')}
          </span>
        )}
      </div>
    </IntelligenceCard>
  );
}

export default FinancialIntelligenceCard;
