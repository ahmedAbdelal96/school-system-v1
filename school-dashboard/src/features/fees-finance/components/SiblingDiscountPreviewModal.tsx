'use client';

import React, { useState, useMemo } from 'react';
import { useTranslations } from 'next-intl';
import { StudentNameWithCode } from '@/components/common/StudentNameWithCode';
import {
  Users,
  Sparkles,
  Loader2,
  X,
  TrendingDown,
  Building2,
  AlertCircle,
  GraduationCap,
  Wallet,
  Receipt,
  Search,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import Badge from '@/components/ui/badge/Badge';
import { KpiCard } from '@/components/dashboard/KpiCard';
import { usePreviewSiblingDiscounts } from '@/lib/api/hooks/use-fees-finance';
import type { SiblingDiscountPreviewResponse } from '@/types/fees-finance';

interface SiblingDiscountPreviewModalProps {
  open: boolean;
  onClose: () => void;
  structureOptions?: Array<{ value: string; label: string }>;
  currency?: string;
}

export function SiblingDiscountPreviewModal({
  open,
  onClose,
  structureOptions = [],
  currency = '',
}: SiblingDiscountPreviewModalProps) {
  const t = useTranslations('feesFinance');
  const previewMutation = usePreviewSiblingDiscounts();

  const [selectedStructureId, setSelectedStructureId] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [result, setResult] = useState<SiblingDiscountPreviewResponse | null>(null);
  const families = result?.families;

  const filteredFamilies = useMemo(() => {
    if (!families) return [];
    if (!searchTerm.trim()) return families;
    const term = searchTerm.toLowerCase();
    return families.filter(
      (fam) =>
        (fam.parentName && fam.parentName.toLowerCase().includes(term)) ||
        fam.students.some(
          (s) =>
            (s.studentName && s.studentName.toLowerCase().includes(term)) ||
            (s.studentCode && s.studentCode.toLowerCase().includes(term)) ||
            s.studentId.toLowerCase().includes(term),
        ),
    );
  }, [families, searchTerm]);

  if (!open) return null;

  const handleRunSimulation = async () => {
    const data = await previewMutation.mutateAsync({
      structureId: selectedStructureId || undefined,
    });
    setResult(data);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="relative flex max-h-[90vh] w-full max-w-5xl flex-col rounded-2xl border border-border-light bg-surface-elevated shadow-2xl overflow-hidden">
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-border-light p-5 bg-surface-secondary/50">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-text-primary">
                {t('siblingPolicy.previewTitle')}
              </h3>
              <p className="text-xs text-text-secondary">
                {t('siblingPolicy.previewSubtitle')}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="rounded-xl p-2 text-text-muted hover:bg-surface-tertiary hover:text-text-primary transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-6">
          {/* Controls Bar */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end justify-between bg-surface-secondary/40 p-4 rounded-xl border border-border-light">
            <div className="flex-1 max-w-md">
              <label className="text-xs font-bold text-text-primary block mb-1.5">
                {t('structures.title')} / Fee Schedule
              </label>
              <select
                value={selectedStructureId}
                onChange={(e) => setSelectedStructureId(e.target.value)}
                className="w-full rounded-xl border border-border-light bg-surface-primary py-2 px-3 text-xs sm:text-sm text-text-primary focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-brand-500"
              >
                <option value="">{t('siblingPolicy.selectStructure')}</option>
                {structureOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <Button
              size="sm"
              onClick={handleRunSimulation}
              disabled={previewMutation.isPending || !selectedStructureId}
              className="h-9 px-4 shrink-0"
            >
              {previewMutation.isPending ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4 mr-2 text-amber-400" />
              )}
              {t('siblingPolicy.previewButton')}
            </Button>
          </div>

          {/* KPI Summary Cards if result available */}
          {result && (
            <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
              <KpiCard
                title={t('siblingPolicy.totalStudents')}
                value={result.totalStudents}
                icon={<GraduationCap className="h-5 w-5" />}
                iconBg="bg-blue-500/10"
                iconColor="text-blue-600 dark:text-blue-400"
                footer="Analyzed cohort size"
              />

              <KpiCard
                title={t('siblingPolicy.eligibleFamilies')}
                value={result.eligibleFamiliesCount}
                icon={<Users className="h-5 w-5" />}
                iconBg="bg-indigo-500/10"
                iconColor="text-indigo-600 dark:text-indigo-400"
                footer="Multi-child households"
              />

              <KpiCard
                title={t('siblingPolicy.totalDiscount')}
                value={`${result.totalDiscountAmount.toLocaleString()} ${currency}`}
                icon={<TrendingDown className="h-5 w-5" />}
                iconBg="bg-emerald-500/10"
                iconColor="text-emerald-600 dark:text-emerald-400"
                footer="Total credit waivers"
              />

              <KpiCard
                title={t('siblingPolicy.totalNet')}
                value={`${result.totalNetAmount.toLocaleString()} ${currency}`}
                icon={<Receipt className="h-5 w-5" />}
                iconBg="bg-brand-500/10"
                iconColor="text-brand-600 dark:text-brand-400"
                footer="Projected net revenue"
              />
            </div>
          )}

          {/* Families Breakdown */}
          {result && result.families.length > 0 ? (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <h4 className="text-sm font-bold text-text-primary">
                  Eligible Multi-Child Families ({filteredFamilies.length} / {result.families.length})
                </h4>

                <div className="relative min-w-[220px]">
                  <Search className="absolute left-3 rtl:left-auto rtl:right-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-text-muted" />
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Search parent or student..."
                    className="w-full pl-9 rtl:pl-3 rtl:pr-9 pr-3 py-1.5 rounded-xl border border-border-light bg-surface-secondary text-xs text-text-primary placeholder:text-text-muted focus:outline-none focus:border-brand-500 transition-colors"
                  />
                </div>
              </div>

              <div className="space-y-3">
                {filteredFamilies.map((family) => (
                  <div
                    key={family.parentId}
                    className="rounded-2xl border border-border-light bg-surface-secondary/20 overflow-hidden shadow-theme-xs"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between bg-surface-secondary/60 px-4 py-3 border-b border-border-light gap-2">
                      <div className="flex items-center gap-2.5">
                        <div className="p-1 rounded-lg bg-primary/10 text-primary">
                          <Building2 className="h-4 w-4" />
                        </div>
                        <span className="font-bold text-text-primary text-sm">
                          {family.parentName || 'Family'}
                        </span>
                        <Badge variant="light" color="primary" size="sm">
                          {family.childrenCount} Active Enrolled Children
                        </Badge>
                      </div>

                      <div className="text-xs text-text-secondary flex flex-wrap items-center gap-3">
                        <span>Gross: <strong className="text-text-primary">{family.totalGross.toLocaleString()} {currency}</strong></span>
                        <span className="text-success font-semibold">
                          Discount: -{family.totalDiscount.toLocaleString()} {currency}
                        </span>
                        <span className="font-bold text-text-primary">
                          Net: {family.totalNet.toLocaleString()} {currency}
                        </span>
                      </div>
                    </div>

                    <div className="divide-y divide-border-light bg-surface-elevated">
                      {family.students.map((st) => (
                        <div
                          key={st.studentId}
                          className="flex flex-col sm:flex-row sm:items-center justify-between px-4 py-3 text-xs hover:bg-surface-tertiary/30 transition-colors gap-2"
                        >
                          <div className="flex items-center gap-3">
                            <Badge
                              variant="light"
                              color={st.siblingRank === 1 ? 'dark' : 'primary'}
                              size="sm"
                            >
                              {t('siblingPolicy.rankBadge', { rank: st.siblingRank })}
                            </Badge>
                            <span className="font-semibold text-text-primary">
                              <StudentNameWithCode name={st.studentName || st.studentId} code={st.studentCode} />
                            </span>
                          </div>

                          <div className="flex items-center gap-5 self-end sm:self-center">
                            <span className="text-text-secondary font-mono">
                              Gross: {st.grossAmount.toLocaleString()} {currency}
                            </span>
                            <span
                              className={`font-semibold font-mono ${
                                st.discountAmount > 0 ? 'text-success' : 'text-text-muted'
                              }`}
                            >
                              {st.discountPercent}% (-{st.discountAmount.toLocaleString()} {currency})
                            </span>
                            <span className="font-bold text-text-primary font-mono w-28 text-right rtl:text-left">
                              Net: {st.netAmount.toLocaleString()} {currency}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : result && result.families.length === 0 ? (
            <div className="p-12 text-center text-text-muted flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-border-light bg-surface-secondary/20">
              <AlertCircle className="h-8 w-8 text-text-muted" />
              <p className="text-sm font-medium">{t('siblingPolicy.noDiscountsFound')}</p>
              <p className="text-xs text-text-secondary max-w-sm">
                Ensure students have linked active Parent relations and tuition fee structures configured.
              </p>
            </div>
          ) : (
            <div className="p-12 text-center text-text-muted flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-border-light bg-surface-secondary/20">
              <Sparkles className="h-8 w-8 text-amber-500/60" />
              <p className="text-sm font-medium">Ready to simulate sibling discounts</p>
              <p className="text-xs text-text-secondary max-w-sm">
                Click &ldquo;Preview Sibling Discounts&rdquo; above to dry-run calculations across all active student cohorts.
              </p>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="flex items-center justify-end border-t border-border-light p-4 bg-surface-secondary/50">
          <Button variant="outline" size="sm" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    </div>
  );
}
