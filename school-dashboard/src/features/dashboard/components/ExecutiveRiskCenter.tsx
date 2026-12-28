'use client';

import React, { useState, useMemo, useCallback } from 'react';
import { useTranslations, useLocale } from 'next-intl';
import { RiskCenterCard, RiskAlert } from '@/components/dashboard/RiskCenterCard';
import { useInterventionActions, useCompleteIntervention, useInterventionEffectiveness } from '@/lib/api/hooks/use-dashboard';
import type { OperationalRiskAlert, OperationalOpportunity } from '@/types/operational-intelligence';

interface ExecutiveRiskCenterProps {
  alerts?: OperationalRiskAlert[] | any[];
  opportunities?: OperationalOpportunity[];
  isLoading?: boolean;
}

export function ExecutiveRiskCenter({
  alerts = [],
  opportunities = [],
  isLoading,
}: ExecutiveRiskCenterProps) {
  const t = useTranslations('dashboard');
  const locale = useLocale();
  const isAr = locale === 'ar';
  const [activeFilter, setActiveFilter] = useState<'ALL' | 'CRITICAL' | 'WARNING' | 'OPPORTUNITY'>('ALL');

  const { data: interventionTasks = [], isLoading: isTasksLoading, isError: isTasksError, error: tasksError, refetch: refetchTasks } = useInterventionActions();
  const { data: effectivenessOverview } = useInterventionEffectiveness();
  const { mutate: completeIntervention } = useCompleteIntervention();

  const domainSuccessMap = useMemo(() => {
    const map = new Map<string, number>();
    effectivenessOverview?.byDomain?.forEach((d) => {
      map.set(d.domain.toUpperCase(), d.successRate);
    });
    return map;
  }, [effectivenessOverview]);

  const handleComplete = useCallback((id: string) => {
    completeIntervention({ id });
  }, [completeIntervention]);

  const combinedItems: RiskAlert[] = useMemo(() => {
    // 1. Operational risks passed via props
    const riskItems: RiskAlert[] = alerts.map((alert) => {
      const domainKey = (alert.domain || alert.category || 'OPERATIONS').toUpperCase();
      return {
        id: alert.id,
        category: alert.domain || alert.category || 'Operations',
        severity: alert.severity,
        title: isAr && alert.titleAr ? alert.titleAr : alert.title,
        message: isAr && alert.messageAr ? alert.messageAr : alert.message,
        actionUrl: alert.actionUrl,
        actionLabel:
          isAr && alert.actionLabelAr
            ? alert.actionLabelAr
            : alert.actionLabel || t('executive.risks.resolve'),
        assignedRole: alert.assignedRole,
        assignedTo: alert.assignedTo,
        deadline: alert.deadline,
        status: alert.status,
        successProbability: domainSuccessMap.get(domainKey),
        onComplete: handleComplete,
      };
    });

    // 2. Active intervention tasks from InterventionEngine
    const activeTasks = interventionTasks.filter((task) => task.status !== 'COMPLETED');
    const existingIds = new Set(riskItems.map((r) => r.id));

    const taskItems: RiskAlert[] = activeTasks
      .filter((task) => !existingIds.has(task.id))
      .map((task) => {
        const domainKey = (task.domain || '').toUpperCase();
        return {
          id: task.id,
          category: task.domain || 'Intervention',
          severity: (task.priority === 'CRITICAL' ? 'CRITICAL' : task.priority === 'HIGH' ? 'WARNING' : 'INFO') as 'CRITICAL' | 'WARNING' | 'INFO',
          title: isAr && task.titleAr ? task.titleAr : task.title,
          message: isAr && task.descriptionAr ? task.descriptionAr : task.description,
          actionUrl: task.actionUrl,
          actionLabel:
            isAr && task.actionLabelAr
              ? task.actionLabelAr
              : task.actionLabel || t('executive.risks.resolve'),
          assignedRole: task.assignedToName ? `${task.assignedRole} (${task.assignedToName})` : task.assignedRole,
          deadline: task.isOverdue
            ? `⚠️ ${isAr ? 'متجاوز للمهلة' : 'Overdue'}`
            : task.deadlineAt
            ? new Date(task.deadlineAt).toLocaleDateString(isAr ? 'ar-EG' : 'en-US', {
                month: 'short',
                day: 'numeric',
              })
            : task.deadline,
          status: task.status,
          successProbability: domainSuccessMap.get(domainKey),
          onComplete: handleComplete,
        };
      });

    // 3. Operational opportunities
    const opportunityItems: RiskAlert[] = opportunities.map((opp) => ({
      id: opp.id,
      category: opp.domain || 'Opportunity',
      severity: 'INFO' as const,
      title: isAr && opp.titleAr ? opp.titleAr : `💡 ${opp.title}`,
      message: isAr && opp.messageAr ? opp.messageAr : opp.message,
      actionUrl: opp.actionUrl,
      actionLabel:
        isAr && opp.actionLabelAr ? opp.actionLabelAr : opp.actionLabel || t('executive.risks.viewOpportunity'),
    }));

    const all = [...taskItems, ...riskItems, ...opportunityItems];

    if (activeFilter === 'CRITICAL') {
      return all.filter((item) => item.severity === 'CRITICAL');
    }
    if (activeFilter === 'WARNING') {
      return all.filter((item) => item.severity === 'WARNING');
    }
    if (activeFilter === 'OPPORTUNITY') {
      return opportunityItems;
    }
    return all;
  }, [alerts, interventionTasks, opportunities, activeFilter, isAr, t, domainSuccessMap, handleComplete]);

  const criticalCount = combinedItems.filter((a) => a.severity === 'CRITICAL').length;
  const warningCount = combinedItems.filter((a) => a.severity === 'WARNING').length;
  const opportunityCount = opportunities.length;

  return (
    <div className="space-y-3">
      {/* Priority Filter Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <div className="flex items-center gap-1.5 p-1 rounded-xl bg-surface-secondary/70 border border-border-light text-xs font-bold">
          <button
            type="button"
            onClick={() => setActiveFilter('ALL')}
            className={`px-3 py-1.5 rounded-lg transition-colors ${
              activeFilter === 'ALL'
                ? 'bg-surface-elevated text-text-primary shadow-xs border border-border-light'
                : 'text-text-secondary hover:text-text-primary'
            }`}
          >
            {t('executive.risks.allItems')} ({alerts.length + opportunities.length})
          </button>

          {criticalCount > 0 && (
            <button
              type="button"
              onClick={() => setActiveFilter('CRITICAL')}
              className={`px-3 py-1.5 rounded-lg transition-colors flex items-center gap-1.5 ${
                activeFilter === 'CRITICAL'
                  ? 'bg-rose-500 text-white shadow-xs'
                  : 'text-rose-600 dark:text-rose-400 hover:bg-rose-500/10'
              }`}
            >
              <span>🔴 {t('executive.risks.criticalTab')}</span>
              <span className="font-mono">({criticalCount})</span>
            </button>
          )}

          {warningCount > 0 && (
            <button
              type="button"
              onClick={() => setActiveFilter('WARNING')}
              className={`px-3 py-1.5 rounded-lg transition-colors flex items-center gap-1.5 ${
                activeFilter === 'WARNING'
                  ? 'bg-amber-500 text-white shadow-xs'
                  : 'text-amber-600 dark:text-amber-400 hover:bg-amber-500/10'
              }`}
            >
              <span>🟡 {t('executive.risks.warningsTab')}</span>
              <span className="font-mono">({warningCount})</span>
            </button>
          )}

          {opportunityCount > 0 && (
            <button
              type="button"
              onClick={() => setActiveFilter('OPPORTUNITY')}
              className={`px-3 py-1.5 rounded-lg transition-colors flex items-center gap-1.5 ${
                activeFilter === 'OPPORTUNITY'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/10'
              }`}
            >
              <span>🟢 {t('executive.risks.opportunitiesTab')}</span>
              <span className="font-mono">({opportunityCount})</span>
            </button>
          )}
        </div>
      </div>

      {(!isTasksError || combinedItems.length > 0) && <RiskCenterCard
        title={t('executive.risks.title')}
        subtitle={t('executive.risks.subtitle')}
        alerts={combinedItems}
        nominalTitle={t('executive.header.allSystemsNominal')}
        nominalMessage={t('executive.risks.noRisks')}
        criticalBadgeLabel={t('executive.risks.critical')}
        isLoading={isLoading || isTasksLoading}
      />}
      {isTasksError && (
        <div role="alert" className="rounded-xl border border-border-light bg-surface-secondary p-4 text-sm text-text-secondary">
          {((tasksError as { response?: { status?: number } })?.response?.status === 403)
            ? t('executive.risks.tasksRestricted')
            : <>{t('executive.risks.tasksUnavailable')} <button type="button" className="underline" onClick={() => void refetchTasks()}>{t('executive.errors.retry')}</button></>}
        </div>
      )}
    </div>
  );
}

export default ExecutiveRiskCenter;
