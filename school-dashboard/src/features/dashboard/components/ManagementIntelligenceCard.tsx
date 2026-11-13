'use client';

import React from 'react';
import { Activity, AlertCircle, CheckCircle2, LockKeyhole, Settings2 } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { IntelligenceCard } from '@/components/dashboard/IntelligenceCard';
import type { ManagementIndicator, ManagementIndicatorStatus } from '@/types/operational-intelligence';

interface ManagementIntelligenceCardProps {
  intelligence?: { indicators: ManagementIndicator[] };
  isLoading?: boolean;
}

const statusIcon: Record<ManagementIndicatorStatus, React.ReactNode> = {
  healthy: <CheckCircle2 className="h-3.5 w-3.5" />,
  attention: <AlertCircle className="h-3.5 w-3.5" />,
  critical: <AlertCircle className="h-3.5 w-3.5" />,
  unavailable: <Activity className="h-3.5 w-3.5" />,
  partial: <Activity className="h-3.5 w-3.5" />,
  restricted: <LockKeyhole className="h-3.5 w-3.5" />,
  not_configured: <Settings2 className="h-3.5 w-3.5" />,
};

const statusClass: Record<ManagementIndicatorStatus, string> = {
  healthy: 'text-emerald-700 bg-emerald-500/10',
  attention: 'text-amber-700 bg-amber-500/10',
  critical: 'text-rose-700 bg-rose-500/10',
  unavailable: 'text-slate-600 bg-slate-500/10',
  partial: 'text-slate-600 bg-slate-500/10',
  restricted: 'text-violet-700 bg-violet-500/10',
  not_configured: 'text-blue-700 bg-blue-500/10',
};

export function ManagementIntelligenceCard({ intelligence, isLoading }: ManagementIntelligenceCardProps) {
  const t = useTranslations('dashboard');
  const locale = useLocale();
  const isAr = locale === 'ar';
  const indicators = intelligence?.indicators ?? [];

  return (
    <IntelligenceCard
      title={t('executive.management.title')}
      subtitle={t('executive.management.subtitle')}
      icon={<Activity className="h-4 w-4" />}
      iconBg="bg-brand-500/10"
      iconColor="text-brand-600 dark:text-brand-400"
      isLoading={isLoading || !intelligence}
    >
      {indicators.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border-light bg-surface-secondary/50 p-6 text-center text-xs text-text-muted">
          {t('executive.management.noData')}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {indicators.map((indicator) => {
            const label = t(`executive.management.indicators.${indicator.key}`, { defaultValue: indicator.key });
            const statusLabel = t(`executive.management.status.${indicator.status}`);
            const explanation = isAr ? indicator.explanationAr : indicator.explanation;
            const actionLabel = isAr ? indicator.actionLabelAr : indicator.actionLabel;

            return (
              <div key={indicator.key} className="rounded-xl border border-border-light bg-surface-secondary p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-text-primary">{label}</p>
                    <p className="mt-1 text-[11px] leading-5 text-text-muted">{explanation}</p>
                  </div>
                  <span className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-1 text-[10px] font-bold ${statusClass[indicator.status]}`}>
                    {statusIcon[indicator.status]}
                    {statusLabel}
                  </span>
                </div>
                <div className="mt-3 flex items-end justify-between gap-2">
                  <span className="text-xl font-extrabold text-text-primary">
                    {indicator.value === null ? '—' : indicator.value.toLocaleString()}
                    {indicator.value !== null && indicator.unit === 'percent' ? '%' : ''}
                  </span>
                  {indicator.actionUrl && actionLabel ? (
                    <Link href={indicator.actionUrl} className="text-[11px] font-bold text-primary hover:underline">
                      {actionLabel}
                    </Link>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </IntelligenceCard>
  );
}

export default ManagementIntelligenceCard;
