'use client';

import React from 'react';
import { useTranslations, useLocale } from 'next-intl';
import {
  Sparkles,
  ShieldCheck,
  TrendingUp,
  GraduationCap,
  Users,
  CheckCircle2,
  AlertTriangle,
  Clock,
} from 'lucide-react';
import Badge from '@/components/ui/badge/Badge';
import type { DailyExecutiveBrief, OperationalIntelligenceSummary } from '@/types/operational-intelligence';

interface DailyExecutiveBriefCardProps {
  brief?: DailyExecutiveBrief;
  summary?: OperationalIntelligenceSummary;
  isLoading?: boolean;
}

export function DailyExecutiveBriefCard({
  brief,
  summary,
  isLoading,
}: DailyExecutiveBriefCardProps) {
  const t = useTranslations('dashboard');
  const locale = useLocale();
  const isAr = locale === 'ar';

  if (isLoading) {
    return (
      <div className="rounded-2xl border border-border-light bg-surface-elevated p-5 sm:p-6 shadow-theme-xs animate-pulse space-y-4">
        <div className="h-6 w-56 bg-surface-tertiary rounded-xl" />
        <div className="h-4 w-96 bg-surface-tertiary rounded" />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 pt-2">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-20 bg-surface-tertiary rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  if (!brief) return null;

  const statusLabels: Record<string, string> = {
    Healthy: t('executive.brief.statusHealthy'),
    'Action Required': t('executive.brief.statusAction'),
    Unavailable: t('executive.management.status.unavailable'),
    Restricted: t('executive.management.status.restricted'),
    'Intervention Needed': t('executive.brief.statusAction'),
    Nominal: t('executive.brief.statusNormal'),
    Warning: t('executive.brief.statusAction'),
    Opportunity: t('executive.brief.statusReview'),
    'Good Standing': t('executive.brief.statusNormal'),
  };
  const statusLabel = (value: string) => statusLabels[value] ?? t('executive.management.status.unavailable');

  return (
    <div className="rounded-2xl border border-border-light bg-surface-elevated p-5 sm:p-6 shadow-theme-xs space-y-5">
      {/* Header / Greeting Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400">
              <Sparkles className="h-4 w-4" />
            </div>
            <h2 className="text-lg sm:text-xl font-black text-text-primary tracking-tight">
              {isAr && brief.greetingAr ? brief.greetingAr : brief.greeting}
            </h2>
          </div>
          <p className="text-xs sm:text-sm text-text-secondary font-medium">
            {isAr && brief.headlineAr ? brief.headlineAr : brief.headline}
          </p>
        </div>

        {summary && (
          <div className="flex items-center gap-2 self-start sm:self-center">
            {summary.criticalCount > 0 && (
              <Badge variant="solid" color="error" size="sm">
                {summary.criticalCount} {t('executive.brief.critical')}
              </Badge>
            )}
            {summary.warningCount > 0 && (
              <Badge variant="light" color="warning" size="sm">
                {summary.warningCount} {t('executive.brief.warnings')}
              </Badge>
            )}
            {summary.opportunityCount > 0 && (
              <Badge variant="light" color="primary" size="sm">
                {summary.opportunityCount} {t('executive.brief.opportunities')}
              </Badge>
            )}
          </div>
        )}
      </div>

      {/* 4 Domain Highlight Tiles */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 pt-1">
        {/* Finance Highlight */}
        <div className="rounded-xl border border-border-light bg-surface-secondary/40 p-3.5 space-y-1.5 hover:bg-surface-secondary/70 transition-colors">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-text-muted uppercase">
              {t('executive.brief.financialStatus')}
            </span>
            <Badge
              variant="light"
              color={brief.financial.status === 'Healthy' ? 'success' : 'warning'}
              size="sm"
            >
              {statusLabel(brief.financial.status)}
            </Badge>
          </div>
          <p className="text-xs text-text-primary font-semibold leading-relaxed">
            {isAr && brief.financial.highlightAr
              ? brief.financial.highlightAr
              : brief.financial.highlight}
          </p>
          {brief.financial.metric && (
            <span className="text-[11px] font-mono font-bold text-brand-600 dark:text-brand-400 block pt-0.5">
              {brief.financial.metric}
            </span>
          )}
        </div>

        {/* Academic Highlight */}
        <div className="rounded-xl border border-border-light bg-surface-secondary/40 p-3.5 space-y-1.5 hover:bg-surface-secondary/70 transition-colors">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-text-muted uppercase">
              {t('executive.brief.academicPosture')}
            </span>
            <Badge
              variant="light"
              color={brief.academic.status === 'Nominal' ? 'success' : 'primary'}
              size="sm"
            >
              {statusLabel(brief.academic.status)}
            </Badge>
          </div>
          <p className="text-xs text-text-primary font-semibold leading-relaxed">
            {isAr && brief.academic.highlightAr
              ? brief.academic.highlightAr
              : brief.academic.highlight}
          </p>
          {brief.academic.metric && (
            <span className="text-[11px] font-mono font-bold text-brand-600 dark:text-brand-400 block pt-0.5">
              {brief.academic.metric}
            </span>
          )}
        </div>

        {/* Attendance Highlight */}
        <div className="rounded-xl border border-border-light bg-surface-secondary/40 p-3.5 space-y-1.5 hover:bg-surface-secondary/70 transition-colors">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-text-muted uppercase">
              {t('executive.brief.campusAttendance')}
            </span>
            <Badge
              variant="light"
              color={brief.attendance.status === 'Nominal' ? 'success' : 'warning'}
              size="sm"
            >
              {statusLabel(brief.attendance.status)}
            </Badge>
          </div>
          <p className="text-xs text-text-primary font-semibold leading-relaxed">
            {isAr && brief.attendance.highlightAr
              ? brief.attendance.highlightAr
              : brief.attendance.highlight}
          </p>
          {brief.attendance.metric && (
            <span className="text-[11px] font-mono font-bold text-brand-600 dark:text-brand-400 block pt-0.5">
              {brief.attendance.metric}
            </span>
          )}
        </div>

        {/* Family Highlight */}
        <div className="rounded-xl border border-border-light bg-surface-secondary/40 p-3.5 space-y-1.5 hover:bg-surface-secondary/70 transition-colors">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-text-muted uppercase">
              {t('executive.brief.familyAndCohort')}
            </span>
            <Badge
              variant="light"
              color={brief.family.status === 'Good Standing' ? 'success' : 'primary'}
              size="sm"
            >
              {statusLabel(brief.family.status)}
            </Badge>
          </div>
          <p className="text-xs text-text-primary font-semibold leading-relaxed">
            {isAr && brief.family.highlightAr
              ? brief.family.highlightAr
              : brief.family.highlight}
          </p>
          {brief.family.metric && (
            <span className="text-[11px] font-mono font-bold text-brand-600 dark:text-brand-400 block pt-0.5">
              {brief.family.metric}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
