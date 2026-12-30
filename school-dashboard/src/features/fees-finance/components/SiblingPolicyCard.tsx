'use client';

import React, { useState } from 'react';
import { useTranslations } from 'next-intl';
import {
  Users,
  Plus,
  Trash2,
  Save,
  Loader2,
  Sparkles,
  ShieldCheck,
  Percent,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import Select from '@/components/form/Select';
import Badge from '@/components/ui/badge/Badge';
import { ActionToolbar } from '@/components/dashboard/ActionToolbar';
import {
  useFeeTypes,
  useSiblingPolicy,
  useUpdateSiblingPolicy,
} from '@/lib/api/hooks/use-fees-finance';
import type { SiblingDiscountTier, SiblingPolicyConfig, SiblingRankingBasis } from '@/types/fees-finance';
import { toast } from 'sonner';

const DEFAULT_TIERS: SiblingDiscountTier[] = [
  { rank: 1, discountPercent: 0 },
  { rank: 2, discountPercent: 10 },
  { rank: 3, discountPercent: 20 },
  { rank: 4, discountPercent: 25 },
];

function cloneTiers(tiers: SiblingDiscountTier[]) {
  return tiers.map((tier) => ({ ...tier }));
}

function getPolicyEditorKey(policyData: SiblingPolicyConfig) {
  return [
    policyData.updatedAt ?? '',
    policyData.enabled,
    policyData.rankingBasis,
    policyData.applicableFeeTypes?.join('|') ?? '',
    (policyData.tiers ?? [])
      .map((tier) => `${tier.rank}:${tier.discountPercent}:${tier.maxDiscountAmount ?? ''}`)
      .join('|'),
  ].join('::');
}

interface SiblingPolicyCardProps {
  onOpenPreview?: () => void;
}

export function SiblingPolicyCard({ onOpenPreview }: SiblingPolicyCardProps) {
  const { data: policyData, isLoading } = useSiblingPolicy();

  if (isLoading) {
    return <SiblingPolicyLoading />;
  }

  if (!policyData) {
    return null;
  }

  return (
    <SiblingPolicyEditor
      key={getPolicyEditorKey(policyData)}
      policyData={policyData}
      onOpenPreview={onOpenPreview}
    />
  );
}

interface SiblingPolicyEditorProps {
  policyData: SiblingPolicyConfig;
  onOpenPreview?: () => void;
}

function SiblingPolicyEditor({ policyData, onOpenPreview }: SiblingPolicyEditorProps) {
  const t = useTranslations('feesFinance');
  const updateMutation = useUpdateSiblingPolicy();

  const [enabled, setEnabled] = useState(() => Boolean(policyData.enabled));
  const [rankingBasis, setRankingBasis] = useState<SiblingRankingBasis>(() => policyData.rankingBasis || 'AGE');
  // Selected from fee types that already exist in this school's
  // structures — never free text, so a spelling difference cannot
  // silently break the discount. Types saved earlier but no longer in
  // any structure stay visible (marked) so they can be unselected.
  const feeTypesQuery = useFeeTypes();
  const [applicableFeeTypes, setApplicableFeeTypes] = useState<string[]>(
    () => policyData.applicableFeeTypes ?? [],
  );
  const existingFeeTypes = (feeTypesQuery.data ?? []).map((row) => row.feeType);
  const selectableFeeTypes = Array.from(new Set([...existingFeeTypes, ...applicableFeeTypes]));
  const [tiers, setTiers] = useState<SiblingDiscountTier[]>(() =>
    cloneTiers(policyData.tiers?.length ? policyData.tiers : DEFAULT_TIERS),
  );

  const handleAddTier = () => {
    const nextRank = tiers.length > 0 ? Math.max(...tiers.map((t) => t.rank)) + 1 : 1;
    setTiers([...tiers, { rank: nextRank, discountPercent: 25 }]);
  };

  const handleRemoveTier = (index: number) => {
    if (tiers.length <= 1) return;
    const updated = tiers.filter((_, i) => i !== index);
    setTiers(updated);
  };

  const handleTierChange = (index: number, field: 'discountPercent' | 'maxDiscountAmount', value: string) => {
    const updated = [...tiers];
    const num = parseFloat(value);
    if (field === 'discountPercent') {
      updated[index].discountPercent = isNaN(num) ? 0 : Math.min(100, Math.max(0, num));
    } else {
      updated[index].maxDiscountAmount = isNaN(num) ? undefined : num;
    }
    setTiers(updated);
  };

  const handleSave = async () => {
    const payload = {
      enabled,
      rankingBasis,
      applicableFeeTypes,
      tiers: [...tiers].sort((a, b) => a.rank - b.rank),
    };

    try {
      await updateMutation.mutateAsync(payload);
      toast.success(t('siblingPolicy.saveSuccess'));
    } catch (err: any) {
      toast.error(err?.message || 'Failed to update sibling policy');
    }
  };

  return (
    <div className="rounded-2xl border border-border-light bg-surface-elevated shadow-theme-xs overflow-hidden">
      {/* Header with ActionToolbar */}
      <div className="p-5 sm:p-6 border-b border-border-light">
        <ActionToolbar
          title={t('siblingPolicy.title')}
          subtitle={t('siblingPolicy.subtitle')}
          actions={[
            ...(onOpenPreview
              ? [
                  {
                    label: t('siblingPolicy.previewButton'),
                    variant: 'outline' as const,
                    icon: <Sparkles className="h-4 w-4 text-amber-500" />,
                    onClick: onOpenPreview,
                  },
                ]
              : []),
            {
              label: t('siblingPolicy.savePolicy'),
              variant: 'default' as const,
              icon: updateMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              ),
              onClick: handleSave,
              disabled: updateMutation.isPending,
            },
          ]}
        />
      </div>

      <div className="p-5 sm:p-6 space-y-6">
        {/* Core Controls */}
        <div className="grid gap-4 md:grid-cols-3 bg-surface-secondary/40 p-4 rounded-xl border border-border-light">
          <div className="flex flex-col justify-center">
            <span className="text-xs font-bold text-text-primary block mb-2">
              {t('siblingPolicy.enabled')}
            </span>
            <div className="flex items-center gap-3">
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  id="policyEnabled"
                  checked={enabled}
                  onChange={(e) => setEnabled(e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-surface-tertiary peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-white after:border-border-light after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary"></div>
              </label>
              <Badge variant="light" color={enabled ? 'success' : 'dark'} size="sm">
                {enabled ? 'Active Policy' : 'Disabled'}
              </Badge>
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-text-primary block mb-1">
              {t('siblingPolicy.rankingBasis')}
            </label>
            <Select
              value={rankingBasis}
              onChange={(val) => setRankingBasis(val as SiblingRankingBasis)}
              options={[
                { value: 'AGE', label: t('siblingPolicy.rankingAge') },
                { value: 'ADMISSION_DATE', label: t('siblingPolicy.rankingAdmission') },
              ]}
            />
          </div>

          <div>
            <span className="text-xs font-bold text-text-primary block mb-1">
              {t('siblingPolicy.applicableFeeTypes')}
            </span>
            {feeTypesQuery.isLoading ? (
              <p className="text-xs text-text-secondary">{t('states.loadingMessage')}</p>
            ) : selectableFeeTypes.length === 0 ? (
              <p className="text-xs text-text-secondary">{t('lookups.feeTypesEmpty')}</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {selectableFeeTypes.map((feeType) => {
                  const selected = applicableFeeTypes.includes(feeType);
                  const orphan = !existingFeeTypes.includes(feeType);
                  return (
                    <button
                      key={feeType}
                      type="button"
                      aria-pressed={selected}
                      onClick={() =>
                        setApplicableFeeTypes((prev) =>
                          selected ? prev.filter((row) => row !== feeType) : [...prev, feeType],
                        )
                      }
                      className={`min-h-11 rounded-full border px-4 py-2 text-sm font-medium transition-colors ${
                        selected
                          ? 'border-primary bg-primary/10 text-primary'
                          : 'border-border-light bg-surface-primary text-text-secondary hover:bg-surface-tertiary'
                      }`}
                    >
                      {selected ? '✓ ' : ''}
                      {feeType}
                      {orphan ? ' *' : ''}
                    </button>
                  );
                })}
              </div>
            )}
            <p className="mt-1 text-xs text-text-secondary">{t('lookups.feeTypesHint')}</p>
          </div>
        </div>

        {/* Tiers Configuration */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400">
                <Percent className="h-4 w-4" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-text-primary">
                  {t('siblingPolicy.tiersTitle')}
                </h4>
                <p className="text-theme-xs text-text-muted">
                  Define progressive discount percentages and maximum fee reductions by sibling birth or enrollment order.
                </p>
              </div>
            </div>

            <Button variant="outline" size="sm" onClick={handleAddTier}>
              <Plus className="h-3.5 w-3.5 mr-1" />
              {t('siblingPolicy.addTier')}
            </Button>
          </div>

          <div className="overflow-x-auto rounded-xl border border-border-light">
            <table className="w-full text-sm text-left rtl:text-right">
              <thead className="bg-surface-secondary/70 text-text-secondary text-xs uppercase font-bold">
                <tr>
                  <th className="p-3.5">{t('siblingPolicy.rank')}</th>
                  <th className="p-3.5">{t('siblingPolicy.discountPercent')}</th>
                  <th className="p-3.5">{t('siblingPolicy.maxDiscountAmount')}</th>
                  <th className="p-3.5 text-right rtl:text-left">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-light bg-surface-elevated">
                {tiers.map((tier, idx) => (
                  <tr key={idx} className="hover:bg-surface-tertiary/40 transition-colors">
                    <td className="p-3.5 font-medium text-text-primary">
                      <div className="flex items-center gap-2">
                        <Badge variant="light" color={tier.rank === 1 ? 'dark' : 'primary'} size="sm">
                          {t('siblingPolicy.rankN', { rank: tier.rank })}
                        </Badge>
                        {tier.rank === 1 && (
                          <span className="text-[11px] text-text-muted italic">
                            (Base child — usually 0%)
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="p-3.5">
                      <div className="flex items-center gap-1.5 max-w-[130px]">
                        <input
                          type="number"
                          min={0}
                          max={100}
                          step={1}
                          value={tier.discountPercent}
                          onChange={(e) => handleTierChange(idx, 'discountPercent', e.target.value)}
                          className="w-20 text-center font-mono text-sm py-1.5 px-2.5 rounded-lg border border-border-light bg-surface-primary text-text-primary focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-brand-500"
                        />
                        <span className="text-xs text-text-muted font-bold">%</span>
                      </div>
                    </td>

                    <td className="p-3.5">
                      <input
                        type="number"
                        min={0}
                        step="any"
                        value={tier.maxDiscountAmount ?? ''}
                        placeholder="No cap (unlimited)"
                        onChange={(e) => handleTierChange(idx, 'maxDiscountAmount', e.target.value)}
                        className="w-36 text-left rtl:text-right font-mono text-sm py-1.5 px-2.5 rounded-lg border border-border-light bg-surface-primary text-text-primary placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-brand-500"
                      />
                    </td>

                    <td className="p-3.5 text-right rtl:text-left">
                      {tiers.length > 1 && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleRemoveTier(idx)}
                          className="text-text-muted hover:text-danger h-8 w-8 p-0"
                          title={t('siblingPolicy.removeTier')}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Ledger Guardrail Notice */}
        <div className="flex items-start gap-3 p-4 rounded-xl bg-brand-500/5 border border-brand-500/15 text-xs text-text-secondary">
          <div className="p-1 rounded-md bg-brand-500/10 text-brand-600 shrink-0 mt-0.5">
            <ShieldCheck className="h-4 w-4" />
          </div>
          <div>
            <span className="font-bold text-text-primary block mb-0.5">
              Strict Double-Entry Ledger Invariant (CONST-001)
            </span>
            <span>
              {t('siblingPolicy.applyDuringGenerationHint')} Gross invoices preserve exact fee schedules, while sibling discounts post as verified credit adjustments against Student Receivables and Discount & Waiver accounts.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

function SiblingPolicyLoading() {
  return (
    <div className="h-64 rounded-2xl border border-border-light bg-surface-elevated p-8 flex items-center justify-center shadow-theme-xs">
      <Loader2 className="h-8 w-8 animate-spin text-primary" />
    </div>
  );
}
