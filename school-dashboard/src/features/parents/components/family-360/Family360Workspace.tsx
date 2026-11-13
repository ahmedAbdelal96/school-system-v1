'use client';

import React, { useState, useMemo } from 'react';
import { useTranslations } from 'next-intl';
import { Link, useRouter } from '@/i18n/navigation';
import {
  Users,
  GraduationCap,
  Receipt,
  History,
  ShieldCheck,
  CreditCard,
  Send,
  Loader2,
  AlertCircle,
  ArrowLeft,
  Sparkles,
} from 'lucide-react';
import { ActionToolbar } from '@/components/dashboard/ActionToolbar';
import { RiskCenterCard } from '@/components/dashboard/RiskCenterCard';
import { ActivityTimeline } from '@/components/dashboard/ActivityTimeline';
import { Family360Header } from './Family360Header';
import { FamilyEngagementRadarCard } from './FamilyEngagementRadarCard';
import { FamilyChildrenNetwork } from './FamilyChildrenNetwork';
import { FamilyFinancialOverview } from './FamilyFinancialOverview';
import { useFamilyIntelligence } from '@/lib/api/hooks/use-family-intelligence';
import { Button } from '@/components/ui/button';

interface Family360WorkspaceProps {
  parentId: string;
}

export function Family360Workspace({ parentId }: Family360WorkspaceProps) {
  const t = useTranslations('parents');
  const router = useRouter();
  const { data, isLoading, isError, refetch } = useFamilyIntelligence(parentId);
  const [activeTab, setActiveTab] = useState<'children' | 'finances' | 'timeline'>('children');
  const [selectedTimelineCategory, setSelectedTimelineCategory] = useState('ALL');
  const timeline = data?.timeline;
  const risks = data?.risks;

  const timelineEvents = useMemo(() => {
    if (!timeline) return [];
    if (selectedTimelineCategory === 'ALL') {
      return timeline.map((item) => ({
        id: item.id,
        title: item.title,
        description: item.description,
        category: item.category,
        timestamp: item.timestamp,
        actorName: item.actorName,
      }));
    }
    return timeline
      .filter((item) => item.category === selectedTimelineCategory)
      .map((item) => ({
        id: item.id,
        title: item.title,
        description: item.description,
        category: item.category,
        timestamp: item.timestamp,
        actorName: item.actorName,
      }));
  }, [timeline, selectedTimelineCategory]);

  const riskAlerts = useMemo(() => {
    if (!risks) return [];
    return risks.map((r) => ({
      id: r.id,
      category: r.domain,
      severity: r.severity,
      title: r.title,
      message: r.explanation,
      actionLabel: r.ctaLabel,
      actionUrl: r.ctaHref,
    }));
  }, [risks]);

  if (isLoading) {
    return (
      <div className="space-y-6 animate-in fade-in duration-200">
        <div className="h-10 w-64 bg-surface-tertiary rounded-xl animate-pulse" />
        <div className="h-44 rounded-2xl border border-border-light bg-surface-elevated animate-pulse p-6" />
        <div className="grid gap-4 md:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-64 rounded-2xl border border-border-light bg-surface-elevated animate-pulse p-5"
            />
          ))}
        </div>
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="rounded-2xl border border-border-light bg-surface-elevated p-12 text-center flex flex-col items-center justify-center space-y-4 shadow-theme-xs">
        <div className="p-3 rounded-2xl bg-rose-500/10 text-rose-600 dark:text-rose-400">
          <AlertCircle className="h-8 w-8" />
        </div>
        <div>
          <h3 className="text-lg font-bold text-text-primary">Family Profile Not Found</h3>
          <p className="text-xs text-text-muted mt-1 max-w-md">
            The requested family household or parent account record does not exist or has been removed.
          </p>
        </div>
        <div className="flex items-center gap-3 pt-2">
          <Button variant="outline" size="sm" onClick={() => router.push('/admin/parents')}>
            <ArrowLeft className="h-4 w-4 mr-1.5 rtl:rotate-180" />
            Back to Parents Directory
          </Button>
          <Button size="sm" onClick={() => refetch()}>
            Retry
          </Button>
        </div>
      </div>
    );
  }

  const { family, engagement, healthRadar, opportunities, children, financial, siblingDiscounts } = data;

  return (
    <div className="space-y-6">
      {/* Action Toolbar */}
      <ActionToolbar
        title="Family 360 Intelligence"
        subtitle={`Unified household profile for ${family.fullName} (${family.activeChildrenCount} active children)`}
        actions={[
          {
            label: 'Parents Directory',
            variant: 'outline',
            icon: <ArrowLeft className="h-4 w-4 rtl:rotate-180" />,
            href: '/admin/parents',
          },
          {
            label: 'Sibling Policy',
            variant: 'outline',
            icon: <Sparkles className="h-4 w-4 text-amber-500" />,
            href: '/admin/fees-finance/sibling-policy',
          },
          {
            label: 'Collect Tuition',
            variant: 'default',
            icon: <CreditCard className="h-4 w-4" />,
            href: `/admin/fees-finance/payments`,
          },
        ]}
      />

      {/* 1. Family Executive Header */}
      <Family360Header family={family} engagement={engagement} />

      {/* 2. Parent Engagement & Relationship Health Radar */}
      <FamilyEngagementRadarCard
        engagement={engagement}
        healthRadar={healthRadar}
        opportunities={opportunities}
      />

      {/* 3. Family Risk Center */}
      {riskAlerts.length > 0 && (
        <RiskCenterCard
          title="Family Risk Center & Action Alerts"
          subtitle="Proactive multi-domain risk alerts synthesized for this family household"
          alerts={riskAlerts}
        />
      )}

      {/* 4. Navigation Workspace Tabs */}
      <div className="border-b border-border-light flex items-center gap-2">
        <button
          type="button"
          onClick={() => setActiveTab('children')}
          className={`flex items-center gap-2 pb-3 px-3 text-sm font-extrabold border-b-2 transition-colors ${
            activeTab === 'children'
              ? 'border-brand-500 text-brand-600 dark:text-brand-400'
              : 'border-transparent text-text-muted hover:text-text-primary'
          }`}
        >
          <GraduationCap className="h-4 w-4" />
          <span>Children Network ({children.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('finances')}
          className={`flex items-center gap-2 pb-3 px-3 text-sm font-extrabold border-b-2 transition-colors ${
            activeTab === 'finances'
              ? 'border-brand-500 text-brand-600 dark:text-brand-400'
              : 'border-transparent text-text-muted hover:text-text-primary'
          }`}
        >
          <Receipt className="h-4 w-4" />
          <span>Financial Standing & Discounts</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('timeline')}
          className={`flex items-center gap-2 pb-3 px-3 text-sm font-extrabold border-b-2 transition-colors ${
            activeTab === 'timeline'
              ? 'border-brand-500 text-brand-600 dark:text-brand-400'
              : 'border-transparent text-text-muted hover:text-text-primary'
          }`}
        >
          <History className="h-4 w-4" />
          <span>Family Activity Timeline ({data.timeline.length})</span>
        </button>
      </div>

      {/* Workspace Content Panels */}
      {activeTab === 'children' && (
        <FamilyChildrenNetwork
          currency={financial.currency}
          isMasked={financial.isMasked}
        >
          {children}
        </FamilyChildrenNetwork>
      )}

      {activeTab === 'finances' && (
        <FamilyFinancialOverview
          financial={financial}
          siblingDiscounts={siblingDiscounts}
        />
      )}

      {activeTab === 'timeline' && (
        <ActivityTimeline
          title="Family Event Stream"
          subtitle="Chronological multi-domain audit trail across admissions, payments, discounts, complaints, and milestones"
          events={timelineEvents}
          selectedCategory={selectedTimelineCategory}
          onSelectCategory={setSelectedTimelineCategory}
          categories={[
            { key: 'ALL', label: 'All Events' },
            { key: 'FINANCE', label: 'Finances & Billing' },
            { key: 'COMPLAINTS', label: 'Complaints' },
            { key: 'EVENTS', label: 'Events & RSVPs' },
            { key: 'ATTENDANCE', label: 'Attendance & Leave' },
            { key: 'ADMINISTRATIVE', label: 'Admissions & Profile' },
          ]}
        />
      )}
    </div>
  );
}
