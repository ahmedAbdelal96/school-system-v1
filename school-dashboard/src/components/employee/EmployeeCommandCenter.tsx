'use client';

import React, { useState, useMemo, useCallback } from 'react';
import { useTranslations, useLocale } from 'next-intl';
import {
  CheckCircle2,
  AlertTriangle,
  Clock,
  Sparkles,
  Zap,
  TrendingUp,
  MessageSquare,
  ArrowUpRight,
  ShieldCheck,
  ListTodo,
} from 'lucide-react';
import { KpiCard } from '@/components/dashboard/KpiCard';
import { RiskCenterCard, RiskAlert } from '@/components/dashboard/RiskCenterCard';
import { IntelligenceCard } from '@/components/dashboard/IntelligenceCard';
import { ActionToolbar, ActionItem } from '@/components/dashboard/ActionToolbar';
import { ActivityTimeline, TimelineEventItem } from '@/components/dashboard/ActivityTimeline';
import { Button } from '@/components/ui/button';
import {
  useEmployeeWorkspace,
  useCompleteEmployeeTask,
  useAddEmployeeTaskComment,
} from '@/lib/api/hooks/use-employee-command';
import type { EmployeeWorkItem, WorkItemBucket } from '@/types/employee-command';

interface EmployeeCommandCenterProps {
  customActions?: ActionItem[];
  className?: string;
}

export function EmployeeCommandCenter({
  customActions = [],
  className = '',
}: EmployeeCommandCenterProps) {
  const t = useTranslations('dashboard');
  const locale = useLocale();
  const isAr = locale === 'ar';

  const { data: workspace, isLoading } = useEmployeeWorkspace();
  const { mutate: completeEmployeeTask } = useCompleteEmployeeTask();
  const commentMutation = useAddEmployeeTaskComment();

  const [activeBucket, setActiveBucket] = useState<WorkItemBucket | 'ALL'>('ALL');
  const [activeTab, setActiveTab] = useState<'QUEUE' | 'TIMELINE'>('QUEUE');

  const items = workspace?.queue || [];
  const dailyBrief = workspace?.dailyBrief;
  const workload = workspace?.workload;

  const criticalCount = items.filter((i) => i.bucket === 'CRITICAL').length;
  const dueTodayCount = items.filter((i) => i.bucket === 'DUE_TODAY').length;
  const upcomingCount = items.filter((i) => i.bucket === 'UPCOMING').length;
  const completedCount = items.filter((i) => i.bucket === 'COMPLETED').length;

  const filteredItems = useMemo(() => {
    if (activeBucket === 'ALL') return items;
    return items.filter((i) => i.bucket === activeBucket);
  }, [items, activeBucket]);

  const handleComplete = useCallback((id: string) => {
    completeEmployeeTask({
      id,
      data: {
        resolutionNotes: 'Completed via Employee Workday Command Center',
        outcome: 'SUCCESS',
      },
    });
  }, [completeEmployeeTask]);

  // Convert tasks to RiskAlert interface for canonical RiskCenterCard rendering
  const mappedAlerts: RiskAlert[] = useMemo(() => {
    return filteredItems.map((item) => ({
      id: item.id,
      category: item.domain || 'Workday',
      severity: item.severity === 'CRITICAL' ? 'CRITICAL' : item.severity === 'HIGH' ? 'WARNING' : 'INFO',
      title: isAr && item.titleAr ? item.titleAr : item.title,
      message: isAr && item.descriptionAr ? item.descriptionAr : item.description,
      actionUrl: item.actionUrl,
      actionLabel: isAr && item.actionLabelAr ? item.actionLabelAr : item.actionLabel || (isAr ? 'معالجة' : 'Execute'),
      deadline: item.deadline,
      status: item.status as any,
      successProbability: item.historicalSuccessProbability,
      onComplete: handleComplete,
    }));
  }, [filteredItems, isAr, handleComplete]);

  // Convert completed and logged items to timeline events
  const timelineEvents: TimelineEventItem[] = useMemo(() => {
    return items
      .filter((i) => i.status === 'COMPLETED' || (i.comments && i.comments.length > 0))
      .map((item) => ({
        id: `tl-${item.id}`,
        title: isAr && item.titleAr ? item.titleAr : item.title,
        description: item.comments?.[0]?.text || item.description,
        category: item.domain || 'Workday',
        timestamp: item.completedAt
          ? new Date(item.completedAt).toLocaleTimeString(isAr ? 'ar-SA' : 'en-US', {
              hour: '2-digit',
              minute: '2-digit',
            })
          : 'Today',
        actorName: item.comments?.[0]?.author || 'You',
        severity: item.status === 'COMPLETED' ? 'SUCCESS' : 'INFO',
      }));
  }, [items, isAr]);

  return (
    <div className={`space-y-6 ${className}`}>
      {/* 1. Daily Workday Morning Brief Card */}
      <div className="rounded-2xl border border-border-light bg-surface-elevated p-5 sm:p-6 shadow-theme-xs">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <span className="p-1.5 rounded-lg bg-brand-500/10 text-brand-600 dark:text-brand-400">
                <Sparkles className="h-4 w-4" />
              </span>
              <h2 className="text-base sm:text-lg font-bold text-text-primary">
                {isAr && dailyBrief?.greetingAr ? dailyBrief.greetingAr : dailyBrief?.greeting || 'Good Morning'}
              </h2>
            </div>
            <p className="text-xs sm:text-theme-xs font-semibold text-text-secondary">
              {isAr && dailyBrief?.headlineAr ? dailyBrief.headlineAr : dailyBrief?.headline}
            </p>
          </div>

          <div className="flex items-center gap-2 bg-surface-secondary px-3 py-2 rounded-xl border border-border-light shrink-0">
            <TrendingUp className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            <div className="text-xs font-bold text-text-primary">
              <span>{isAr ? 'إنجاز اليوم' : 'Workday Progress'}: </span>
              <span className="font-mono text-emerald-600 dark:text-emerald-400">
                {workload?.workdayProgressPct ?? 0}%
              </span>
            </div>
          </div>
        </div>

        {/* Priority Focus Bullets */}
        {dailyBrief?.bulletPoints && dailyBrief.bulletPoints.length > 0 && (
          <div className="mt-4 pt-4 border-t border-border-light grid grid-cols-1 md:grid-cols-3 gap-3">
            {(isAr && dailyBrief.bulletPointsAr ? dailyBrief.bulletPointsAr : dailyBrief.bulletPoints).map(
              (bullet, idx) => (
                <div
                  key={idx}
                  className="flex items-center gap-2 text-xs text-text-secondary bg-surface-secondary/50 p-2.5 rounded-xl border border-border-light"
                >
                  <span className="h-2 w-2 rounded-full bg-brand-500 shrink-0" />
                  <span className="font-medium truncate">{bullet}</span>
                </div>
              ),
            )}
          </div>
        )}
      </div>

      {/* 2. Personal Workload Telemetry KPIs */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <KpiCard
          title={isAr ? 'المهام المعلقة' : 'Pending Tasks'}
          value={workload?.totalPendingTasks ?? 0}
          delta={{
            value: criticalCount,
            isPositive: criticalCount === 0,
            label: isAr ? 'حرجة' : 'critical',
          }}
          icon={<ListTodo className="h-4 w-4" />}
          iconBg="bg-brand-500/10"
          iconColor="text-brand-600 dark:text-brand-400"
          isLoading={isLoading}
        />

        <KpiCard
          title={isAr ? 'عاجل ومطلوب الآن' : 'Critical Attention'}
          value={criticalCount}
          delta={{
            value: criticalCount,
            isPositive: criticalCount === 0,
            label: isAr ? 'أولوية قصوى' : 'Highest SLA',
          }}
          icon={<AlertTriangle className="h-4 w-4" />}
          iconBg="bg-rose-500/10"
          iconColor="text-rose-600 dark:text-rose-400"
          isLoading={isLoading}
        />

        <KpiCard
          title={isAr ? 'تم إنجازه اليوم' : 'Completed Today'}
          value={workload?.completedTodayCount ?? 0}
          delta={{
            value: `${workload?.workdayProgressPct ?? 0}%`,
            isPositive: true,
            label: isAr ? 'تقدم اليوم' : 'progress',
          }}
          icon={<CheckCircle2 className="h-4 w-4" />}
          iconBg="bg-emerald-500/10"
          iconColor="text-emerald-600 dark:text-emerald-400"
          isLoading={isLoading}
        />

        <KpiCard
          title={isAr ? 'معدل الفاعلية' : 'Personal Effectiveness'}
          value={`${workload?.personalEffectivenessScore ?? 92}%`}
          delta={{
            value: `${workload?.avgResponseSpeedMinutes ?? 25}m`,
            isPositive: true,
            label: isAr ? 'سرعة الاستجابة' : 'Avg speed',
          }}
          icon={<Zap className="h-4 w-4" />}
          iconBg="bg-amber-500/10"
          iconColor="text-amber-600 dark:text-amber-400"
          isLoading={isLoading}
        />
      </div>

      {/* 3. Action Toolbar (if custom actions provided) */}
      {customActions.length > 0 && (
        <div className="rounded-2xl border border-border-light bg-surface-elevated p-4 shadow-theme-xs">
          <ActionToolbar
            title={isAr ? 'إجراءات العمل السريعة' : 'Quick Workday Operations'}
            actions={customActions}
          />
        </div>
      )}

      {/* 4. Queue Filter Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <div className="flex items-center gap-1.5 p-1 rounded-xl bg-surface-secondary/70 border border-border-light text-xs font-bold">
          <button
            type="button"
            onClick={() => setActiveBucket('ALL')}
            className={`px-3 py-1.5 rounded-lg transition-colors ${
              activeBucket === 'ALL'
                ? 'bg-surface-elevated text-text-primary shadow-xs border border-border-light'
                : 'text-text-secondary hover:text-text-primary'
            }`}
          >
            {isAr ? 'كافة المهام' : 'All Tasks'} ({items.length})
          </button>

          {criticalCount > 0 && (
            <button
              type="button"
              onClick={() => setActiveBucket('CRITICAL')}
              className={`px-3 py-1.5 rounded-lg transition-colors flex items-center gap-1.5 ${
                activeBucket === 'CRITICAL'
                  ? 'bg-rose-500 text-white shadow-xs'
                  : 'text-rose-600 dark:text-rose-400 hover:bg-rose-500/10'
              }`}
            >
              <span>🔴 {isAr ? 'عاجل' : 'Critical'}</span>
              <span className="font-mono">({criticalCount})</span>
            </button>
          )}

          {dueTodayCount > 0 && (
            <button
              type="button"
              onClick={() => setActiveBucket('DUE_TODAY')}
              className={`px-3 py-1.5 rounded-lg transition-colors flex items-center gap-1.5 ${
                activeBucket === 'DUE_TODAY'
                  ? 'bg-amber-500 text-white shadow-xs'
                  : 'text-amber-600 dark:text-amber-400 hover:bg-amber-500/10'
              }`}
            >
              <span>🟡 {isAr ? 'مستحق اليوم' : 'Due Today'}</span>
              <span className="font-mono">({dueTodayCount})</span>
            </button>
          )}

          {upcomingCount > 0 && (
            <button
              type="button"
              onClick={() => setActiveBucket('UPCOMING')}
              className={`px-3 py-1.5 rounded-lg transition-colors flex items-center gap-1.5 ${
                activeBucket === 'UPCOMING'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-blue-600 dark:text-blue-400 hover:bg-blue-500/10'
              }`}
            >
              <span>🔵 {isAr ? 'قادم' : 'Upcoming'}</span>
              <span className="font-mono">({upcomingCount})</span>
            </button>
          )}

          {completedCount > 0 && (
            <button
              type="button"
              onClick={() => setActiveBucket('COMPLETED')}
              className={`px-3 py-1.5 rounded-lg transition-colors flex items-center gap-1.5 ${
                activeBucket === 'COMPLETED'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/10'
              }`}
            >
              <span>🟢 {isAr ? 'مكتمل' : 'Completed'}</span>
              <span className="font-mono">({completedCount})</span>
            </button>
          )}
        </div>

        {/* View Switcher */}
        <div className="flex items-center gap-1 p-1 rounded-xl bg-surface-secondary/70 border border-border-light text-xs font-semibold">
          <button
            type="button"
            onClick={() => setActiveTab('QUEUE')}
            className={`px-3 py-1.5 rounded-lg transition-colors ${
              activeTab === 'QUEUE'
                ? 'bg-surface-elevated text-text-primary shadow-xs'
                : 'text-text-muted hover:text-text-primary'
            }`}
          >
            {isAr ? 'طابور المهام' : 'Work Queue'}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('TIMELINE')}
            className={`px-3 py-1.5 rounded-lg transition-colors ${
              activeTab === 'TIMELINE'
                ? 'bg-surface-elevated text-text-primary shadow-xs'
                : 'text-text-muted hover:text-text-primary'
            }`}
          >
            {isAr ? 'سجل العمليات' : 'Activity Trace'}
          </button>
        </div>
      </div>

      {/* 5. Main Execution Body */}
      {activeTab === 'QUEUE' ? (
        <RiskCenterCard
          title={isAr ? 'أولويات ومهام يوم العمل' : 'Workday Priority Queue'}
          subtitle={
            isAr
              ? 'المهام الأكاديمية والتشغيلية المسندة المطلوب إنجازها اليوم'
              : 'Assigned academic and operational tasks ranked by SLA and priority'
          }
          alerts={mappedAlerts}
          nominalTitle={isAr ? 'كل المهام مكتملة بنجاح' : 'All Tasks Completed'}
          nominalMessage={
            isAr
              ? 'أحسنت! تم إنجاز كافة المهام المجدولة ليوم العمل الحالي'
              : 'Great job! Zero pending tasks requiring action in this view'
          }
          criticalBadgeLabel={isAr ? 'عاجل' : 'Critical'}
          isLoading={isLoading}
        />
      ) : (
        <ActivityTimeline
          title={isAr ? 'سجل إنجاز يوم العمل' : 'Workday Activity Trace'}
          subtitle={
            isAr
              ? 'سجل الإجراءات المكتملة والملاحظات المدونة خلال اليوم'
              : 'Chronological timeline of resolved tasks and operational notes'
          }
          events={timelineEvents}
          emptyMessage={isAr ? 'لم يتم تسجيل أي عمليات بعد اليوم' : 'No completed actions recorded yet today'}
          isLoading={isLoading}
        />
      )}
    </div>
  );
}

export default EmployeeCommandCenter;
