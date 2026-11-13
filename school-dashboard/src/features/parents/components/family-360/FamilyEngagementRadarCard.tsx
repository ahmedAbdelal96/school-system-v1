'use client';

import React from 'react';
import { useTranslations, useLocale } from 'next-intl';
import { Link } from '@/i18n/navigation';
import {
  Sparkles,
  HeartPulse,
  Activity,
  Award,
  ArrowRight,
  CheckCircle2,
  AlertTriangle,
  Info,
  TrendingUp,
} from 'lucide-react';
import Badge from '@/components/ui/badge/Badge';
import { IntelligenceCard } from '@/components/dashboard/IntelligenceCard';
import type {
  ParentEngagementScore,
  FamilyHealthRadar,
  FamilyRetentionOpportunity,
} from '@/types/family-intelligence';

interface FamilyEngagementRadarCardProps {
  engagement?: ParentEngagementScore;
  healthRadar?: FamilyHealthRadar;
  opportunities?: FamilyRetentionOpportunity[];
  isLoading?: boolean;
}

export function FamilyEngagementRadarCard({
  engagement,
  healthRadar,
  opportunities = [],
  isLoading,
}: FamilyEngagementRadarCardProps) {
  const t = useTranslations('parents');
  const locale = useLocale();
  const isAr = locale === 'ar';

  if (isLoading) {
    return (
      <IntelligenceCard
        title={t('engagement.title')}
        subtitle={t('engagement.subtitle')}
        isLoading={true}
      />
    );
  }

  if (!engagement || !healthRadar) return null;

  const score = engagement.engagementScore;
  const isScoreHigh = engagement.status === 'HIGH';
  const isScoreMedium = engagement.status === 'MEDIUM';

  const statusBadgeColor = isScoreHigh ? 'success' : isScoreMedium ? 'warning' : 'error';
  const statusLabel = isScoreHigh
    ? t('engagement.statusHigh')
    : isScoreMedium
    ? t('engagement.statusMedium')
    : t('engagement.statusLow');

  const signalsList = isAr && engagement.signalsAr?.length ? engagement.signalsAr : engagement.signals;

  return (
    <IntelligenceCard
      title={t('engagement.title')}
      subtitle={t('engagement.subtitle')}
      icon={<HeartPulse className="h-4 w-4" />}
      iconBg="bg-indigo-500/10"
      iconColor="text-indigo-600 dark:text-indigo-400"
    >
      {/* Top Engagement Meter & Score Display */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-xl bg-surface-secondary/50 border border-border-light">
        <div className="flex items-center gap-3.5">
          <div className="relative flex items-center justify-center h-14 w-14 rounded-2xl bg-surface-elevated border border-border-light shadow-theme-xs shrink-0">
            <span
              className={`text-xl font-black font-mono ${
                isScoreHigh
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : isScoreMedium
                  ? 'text-amber-600 dark:text-amber-400'
                  : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              {score}
            </span>
            <span className="absolute -top-1 -right-1 text-[10px] text-text-muted font-bold">%</span>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h4 className="text-sm font-extrabold text-text-primary">
                {t('engagement.scoreLabel')}
              </h4>
              <Badge variant="light" color={statusBadgeColor} size="sm">
                {statusLabel}
              </Badge>
            </div>
            <p className="text-xs text-text-muted mt-0.5">
              {t('engagement.scoreDescription', { score })}
            </p>
          </div>
        </div>

        {/* Signals Tag Stream */}
        {signalsList.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 self-start sm:self-center">
            {signalsList.map((sig, idx) => (
              <span
                key={idx}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-surface-elevated border border-border-light text-[11px] font-semibold text-text-secondary shadow-2xs"
              >
                <Activity className="h-3 w-3 text-brand-500 shrink-0" />
                <span>{sig}</span>
              </span>
            ))}
          </div>
        )}
      </div>

      {/* 5-Dimensional Health Radar Bars */}
      <div className="space-y-3 pt-1">
        <div className="flex items-center justify-between text-xs font-bold text-text-muted px-1">
          <span>{t('engagement.dimensionsHeader')}</span>
          <span>{t('engagement.benchmarkHeader')}</span>
        </div>

        <div className="grid gap-2.5">
          {healthRadar.dimensions.map((dim) => {
            const dimScore = dim.score;
            const dimLabel = isAr && dim.labelAr ? dim.labelAr : dim.label;
            const colorClass =
              dimScore >= 85
                ? 'bg-emerald-500'
                : dimScore >= 70
                ? 'bg-brand-500'
                : dimScore >= 50
                ? 'bg-amber-500'
                : 'bg-rose-500';

            const textColor =
              dimScore >= 85
                ? 'text-emerald-600 dark:text-emerald-400'
                : dimScore >= 70
                ? 'text-brand-600 dark:text-brand-400'
                : dimScore >= 50
                ? 'text-amber-600 dark:text-amber-400'
                : 'text-rose-600 dark:text-rose-400';

            return (
              <div
                key={dim.key}
                className="p-3 rounded-xl bg-surface-secondary/40 border border-border-light hover:bg-surface-secondary/70 transition-colors space-y-1.5"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-extrabold text-text-primary">{dimLabel}</span>
                  <div className="flex items-center gap-2">
                    <span className={`font-mono font-extrabold text-xs ${textColor}`}>
                      {dimScore}%
                    </span>
                  </div>
                </div>
                <div className="h-2 w-full rounded-full bg-surface-tertiary overflow-hidden">
                  <div
                    className={`h-full rounded-full ${colorClass} transition-all duration-500`}
                    style={{ width: `${Math.min(100, Math.max(0, dimScore))}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Retention Opportunities Section */}
      {opportunities.length > 0 && (
        <div className="space-y-2.5 pt-2 border-t border-border-light">
          <div className="flex items-center gap-1.5 text-xs font-bold text-brand-600 dark:text-brand-400">
            <Award className="h-4 w-4 text-amber-500" />
            <span>{t('engagement.retentionOpportunitiesTitle')}</span>
          </div>

          <div className="grid gap-2 sm:grid-cols-1">
            {opportunities.map((opp) => (
              <div
                key={opp.id}
                className="p-3.5 rounded-xl border border-amber-500/20 bg-amber-500/5 dark:bg-amber-500/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Badge variant="light" color="warning" size="sm">
                      {opp.tier === 'VIP_RETENTION'
                        ? t('engagement.tierVip')
                        : t('engagement.tierSibling')}
                    </Badge>
                    <h5 className="text-xs font-extrabold text-text-primary">
                      {isAr && opp.titleAr ? opp.titleAr : opp.title}
                    </h5>
                  </div>
                  <p className="text-[11px] text-text-secondary leading-relaxed max-w-xl">
                    {isAr && opp.rationaleAr ? opp.rationaleAr : opp.rationale}
                  </p>
                </div>

                <Link
                  href={opp.actionUrl}
                  className="inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg bg-amber-500 text-white hover:bg-amber-600 text-xs font-bold shrink-0 transition-colors shadow-2xs self-start sm:self-center"
                >
                  <span>{isAr && opp.actionLabelAr ? opp.actionLabelAr : opp.actionLabel}</span>
                  <ArrowRight className="h-3 w-3 rtl:rotate-180" />
                </Link>
              </div>
            ))}
          </div>
        </div>
      )}
    </IntelligenceCard>
  );
}
