'use client';

import React, { useState } from 'react';
import { useTranslations } from 'next-intl';
import { StudentNameWithCode } from '@/components/common/StudentNameWithCode';
import {
  Receipt,
  TrendingDown,
  CreditCard,
  Percent,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Wallet,
  Calendar,
  Layers,
} from 'lucide-react';
import { KpiCard } from '@/components/dashboard/KpiCard';
import Badge from '@/components/ui/badge/Badge';
import type {
  FamilyFinancialSummary,
  FamilySiblingDiscountItem,
} from '@/types/family-intelligence';

interface FamilyFinancialOverviewProps {
  financial: FamilyFinancialSummary;
  siblingDiscounts: FamilySiblingDiscountItem[];
}

export function FamilyFinancialOverview({
  financial,
  siblingDiscounts = [],
}: FamilyFinancialOverviewProps) {
  const t = useTranslations('parents');
  const [activeTab, setActiveTab] = useState<'invoices' | 'payments' | 'siblingDiscounts'>(
    'invoices',
  );

  const currency = financial.currency || '';
  const isMasked = financial.isMasked;

  const totalAgingSum =
    financial.agingBuckets.current +
    financial.agingBuckets.days30To60 +
    financial.agingBuckets.days60To90 +
    financial.agingBuckets.days90Plus;

  return (
    <div className="space-y-6">
      {/* 5 Standard KPI Cards */}
      <div className="grid gap-3 grid-cols-2 lg:grid-cols-5">
        <KpiCard
          title="Total Billed Tuition"
          value={isMasked ? '••••••' : `${financial.totalBilled.toLocaleString()} ${currency}`}
          icon={<Receipt className="h-5 w-5" />}
          iconBg="bg-blue-500/10"
          iconColor="text-blue-600 dark:text-blue-400"
          footer="Cumulative gross fees"
          isMasked={isMasked}
        />

        <KpiCard
          title="Total Paid"
          value={isMasked ? '••••••' : `${financial.totalPaid.toLocaleString()} ${currency}`}
          icon={<CheckCircle2 className="h-5 w-5" />}
          iconBg="bg-emerald-500/10"
          iconColor="text-emerald-600 dark:text-emerald-400"
          footer="Settled payments"
          isMasked={isMasked}
        />

        <KpiCard
          title="Total Outstanding"
          value={isMasked ? '••••••' : `${financial.totalOutstanding.toLocaleString()} ${currency}`}
          icon={<AlertTriangle className="h-5 w-5" />}
          iconBg="bg-rose-500/10"
          iconColor="text-rose-600 dark:text-rose-400"
          footer="Pending balance"
          isMasked={isMasked}
        />

        <KpiCard
          title="Sibling Discounts"
          value={
            isMasked
              ? '••••••'
              : `${financial.totalSiblingDiscounts.toLocaleString()} ${currency}`
          }
          icon={<Percent className="h-5 w-5" />}
          iconBg="bg-amber-500/10"
          iconColor="text-amber-600 dark:text-amber-400"
          footer="Automated credit waivers"
          isMasked={isMasked}
        />

        <KpiCard
          title="Wallet Balance"
          value={
            isMasked
              ? '••••••'
              : `${financial.totalWalletBalance.toLocaleString()} ${currency}`
          }
          icon={<Wallet className="h-5 w-5" />}
          iconBg="bg-indigo-500/10"
          iconColor="text-indigo-600 dark:text-indigo-400"
          footer="Stored cafeteria funds"
          isMasked={isMasked}
        />
      </div>

      {/* Aging Receivables Breakdown Bar */}
      {!isMasked && totalAgingSum > 0 && (
        <div className="rounded-2xl border border-border-light bg-surface-elevated p-5 sm:p-6 shadow-theme-xs space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <h4 className="text-sm font-bold text-text-primary flex items-center gap-2">
              <Clock className="h-4 w-4 text-brand-600 dark:text-brand-400" />
              Receivable Aging Breakdown ({totalAgingSum.toLocaleString()} {currency})
            </h4>
            <span className="text-xs text-text-muted">
              Past due aging distribution across household invoices
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
            <div className="p-3 rounded-xl bg-surface-secondary/50 border border-border-light">
              <span className="text-[11px] font-bold text-text-muted uppercase block">
                Current (0-30d)
              </span>
              <span className="text-base font-extrabold text-text-primary mt-0.5 block font-mono">
                {financial.agingBuckets.current.toLocaleString()} {currency}
              </span>
            </div>

            <div className="p-3 rounded-xl bg-surface-secondary/50 border border-border-light">
              <span className="text-[11px] font-bold text-amber-600 dark:text-amber-400 uppercase block">
                31 - 60 Days
              </span>
              <span className="text-base font-extrabold text-amber-700 dark:text-amber-300 mt-0.5 block font-mono">
                {financial.agingBuckets.days30To60.toLocaleString()} {currency}
              </span>
            </div>

            <div className="p-3 rounded-xl bg-surface-secondary/50 border border-border-light">
              <span className="text-[11px] font-bold text-orange-600 dark:text-orange-400 uppercase block">
                61 - 90 Days
              </span>
              <span className="text-base font-extrabold text-orange-700 dark:text-orange-300 mt-0.5 block font-mono">
                {financial.agingBuckets.days60To90.toLocaleString()} {currency}
              </span>
            </div>

            <div className="p-3 rounded-xl bg-surface-secondary/50 border border-border-light">
              <span className="text-[11px] font-bold text-rose-600 dark:text-rose-400 uppercase block">
                90+ Days (Critical)
              </span>
              <span className="text-base font-extrabold text-rose-700 dark:text-rose-300 mt-0.5 block font-mono">
                {financial.agingBuckets.days90Plus.toLocaleString()} {currency}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Financial Records Sub-Tabs */}
      <div className="rounded-2xl border border-border-light bg-surface-elevated shadow-theme-xs overflow-hidden">
        <div className="p-4 sm:px-6 border-b border-border-light flex items-center gap-2 bg-surface-secondary/30">
          <button
            type="button"
            onClick={() => setActiveTab('invoices')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
              activeTab === 'invoices'
                ? 'bg-surface-primary text-text-primary shadow-xs border border-border-light'
                : 'text-text-secondary hover:text-text-primary'
            }`}
          >
            Invoices ({financial.invoices.length})
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('payments')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
              activeTab === 'payments'
                ? 'bg-surface-primary text-text-primary shadow-xs border border-border-light'
                : 'text-text-secondary hover:text-text-primary'
            }`}
          >
            Payments ({financial.payments.length})
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('siblingDiscounts')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
              activeTab === 'siblingDiscounts'
                ? 'bg-surface-primary text-text-primary shadow-xs border border-border-light'
                : 'text-text-secondary hover:text-text-primary'
            }`}
          >
            Sibling Discounts ({siblingDiscounts.length})
          </button>
        </div>

        {/* Tab 1: Invoices */}
        {activeTab === 'invoices' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left rtl:text-right text-xs">
              <thead className="bg-surface-secondary/60 text-text-secondary uppercase font-bold border-b border-border-light">
                <tr>
                  <th className="px-5 py-3">Invoice #</th>
                  <th className="px-5 py-3">Student</th>
                  <th className="px-5 py-3">Description</th>
                  <th className="px-5 py-3">Gross</th>
                  <th className="px-5 py-3">Paid</th>
                  <th className="px-5 py-3">Balance</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3">Due Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-light">
                {financial.invoices.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-5 py-8 text-center text-text-muted">
                      No invoices recorded for this family.
                    </td>
                  </tr>
                ) : (
                  financial.invoices.map((inv) => (
                    <tr key={inv.id} className="hover:bg-surface-secondary/40 transition-colors">
                      <td className="px-5 py-3.5 font-mono font-bold text-text-primary">
                        {inv.invoiceNumber}
                      </td>
                      <td className="px-5 py-3.5 font-semibold text-text-primary">
                        <StudentNameWithCode name={inv.studentName} code={inv.studentCode} />
                      </td>
                      <td className="px-5 py-3.5 text-text-secondary">{inv.title}</td>
                      <td className="px-5 py-3.5 font-mono font-semibold text-text-primary">
                        {inv.totalAmount.toLocaleString()} {currency}
                      </td>
                      <td className="px-5 py-3.5 font-mono text-emerald-600 dark:text-emerald-400 font-semibold">
                        {inv.paidAmount.toLocaleString()} {currency}
                      </td>
                      <td className="px-5 py-3.5 font-mono font-bold text-rose-600 dark:text-rose-400">
                        {inv.balanceAmount.toLocaleString()} {currency}
                      </td>
                      <td className="px-5 py-3.5">
                        <Badge
                          variant="light"
                          color={
                            inv.status === 'Paid'
                              ? 'success'
                              : inv.status === 'PartiallyPaid'
                              ? 'warning'
                              : 'error'
                          }
                          size="sm"
                        >
                          {inv.status}
                        </Badge>
                      </td>
                      <td className="px-5 py-3.5 font-mono text-text-secondary">
                        {inv.dueDate}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* Tab 2: Payments */}
        {activeTab === 'payments' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left rtl:text-right text-xs">
              <thead className="bg-surface-secondary/60 text-text-secondary uppercase font-bold border-b border-border-light">
                <tr>
                  <th className="px-5 py-3">Receipt #</th>
                  <th className="px-5 py-3">Student</th>
                  <th className="px-5 py-3">Amount</th>
                  <th className="px-5 py-3">Payment Method</th>
                  <th className="px-5 py-3">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-light">
                {financial.payments.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-5 py-8 text-center text-text-muted">
                      No payments recorded yet.
                    </td>
                  </tr>
                ) : (
                  financial.payments.map((pmt) => (
                    <tr key={pmt.id} className="hover:bg-surface-secondary/40 transition-colors">
                      <td className="px-5 py-3.5 font-mono font-bold text-text-primary">
                        {pmt.receiptNumber}
                      </td>
                      <td className="px-5 py-3.5 font-semibold text-text-primary">
                        <StudentNameWithCode name={pmt.studentName} code={pmt.studentCode} />
                      </td>
                      <td className="px-5 py-3.5 font-mono font-bold text-emerald-600 dark:text-emerald-400">
                        +{pmt.amount.toLocaleString()} {currency}
                      </td>
                      <td className="px-5 py-3.5">
                        <Badge variant="light" color="primary" size="sm">
                          {pmt.method}
                        </Badge>
                      </td>
                      <td className="px-5 py-3.5 font-mono text-text-secondary">
                        {pmt.paymentDate}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* Tab 3: Sibling Discounts */}
        {activeTab === 'siblingDiscounts' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left rtl:text-right text-xs">
              <thead className="bg-surface-secondary/60 text-text-secondary uppercase font-bold border-b border-border-light">
                <tr>
                  <th className="px-5 py-3">Student</th>
                  <th className="px-5 py-3">Sibling Rank</th>
                  <th className="px-5 py-3">Invoice #</th>
                  <th className="px-5 py-3">Discount Rate</th>
                  <th className="px-5 py-3">Credit Amount</th>
                  <th className="px-5 py-3">Effective Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-light">
                {siblingDiscounts.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-8 text-center text-text-muted">
                      No sibling discount adjustments recorded for this family cohort.
                    </td>
                  </tr>
                ) : (
                  siblingDiscounts.map((adj) => (
                    <tr
                      key={adj.adjustmentId}
                      className="hover:bg-surface-secondary/40 transition-colors"
                    >
                      <td className="px-5 py-3.5 font-semibold text-text-primary">
                        <StudentNameWithCode name={adj.studentName} code={adj.studentCode} />
                      </td>
                      <td className="px-5 py-3.5">
                        <Badge
                          variant="light"
                          color={adj.siblingRank === 1 ? 'dark' : 'primary'}
                          size="sm"
                        >
                          Child #{adj.siblingRank}
                        </Badge>
                      </td>
                      <td className="px-5 py-3.5 font-mono text-text-secondary">
                        {adj.invoiceNumber}
                      </td>
                      <td className="px-5 py-3.5 font-bold text-amber-600 dark:text-amber-400">
                        {adj.discountPercent}%
                      </td>
                      <td className="px-5 py-3.5 font-mono font-bold text-emerald-600 dark:text-emerald-400">
                        -{adj.discountAmount.toLocaleString()} {currency}
                      </td>
                      <td className="px-5 py-3.5 font-mono text-text-secondary">
                        {adj.effectiveDate}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
