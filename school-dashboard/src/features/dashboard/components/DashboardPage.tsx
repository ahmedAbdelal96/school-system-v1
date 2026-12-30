'use client';

import React from 'react';
import { useMe } from '@/lib/api/hooks/use-auth';
import { useExecutiveDashboard, useOperationalIntelligence } from '@/lib/api/hooks/use-dashboard';
import { ExecutiveHeader } from '@/features/dashboard/components/ExecutiveHeader';
import { DailyExecutiveBriefCard } from '@/features/dashboard/components/DailyExecutiveBriefCard';
import { StatsOverview } from '@/features/dashboard/components/StatsOverview';
import { FinancialIntelligenceCard } from '@/features/dashboard/components/FinancialIntelligenceCard';
import { AcademicIntelligenceCard } from '@/features/dashboard/components/AcademicIntelligenceCard';
import { ExecutiveRiskCenter } from '@/features/dashboard/components/ExecutiveRiskCenter';
import { OperationalTelemetryCard } from '@/features/dashboard/components/OperationalTelemetryCard';
import CalendarWidget from '@/features/dashboard/components/CalendarWidget';
import { ManagementIntelligenceCard } from '@/features/dashboard/components/ManagementIntelligenceCard';
import { DashboardFailureState } from '@/features/dashboard/components/DashboardFailureState';
import { SchoolDaySection } from '@/features/dashboard/components/SchoolDaySection';

export default function DashboardPage() {
  const { data: me } = useMe();
  const user = me?.user;
  const userName = user?.nameAr || user?.fullName || 'User';
  const authScope = user ? `${user.id}:${user.schoolId ?? 'global'}:${(user.roles ?? []).slice().sort().join(',')}:${(user.permissions ?? []).slice().sort().join(',')}` : undefined;

  const {
    data: executiveData,
    isLoading: isExecutiveLoading,
    isError: isExecutiveError,
    refetch: refetchExecutive,
  } = useExecutiveDashboard(authScope);

  const {
    data: intelligenceData,
    isLoading: isIntelligenceLoading,
  } = useOperationalIntelligence(authScope);

  const isLoading = isExecutiveLoading || isIntelligenceLoading;

  if (isExecutiveError) {
    return <DashboardFailureState onRetry={() => void refetchExecutive()} />;
  }

  return (
    <div className="space-y-6">
      {/* 0. School day: today's computed numbers first, one click to each filtered list */}
      <SchoolDaySection />

      {/* 1. Executive Header & Quick Command Center */}
      <ExecutiveHeader
        header={executiveData?.schoolHeader}
        userName={userName}
        isLoading={isExecutiveLoading}
      />

      {/* 2. Daily Executive Morning Brief (Cross-Domain Health) */}
      <DailyExecutiveBriefCard
        brief={intelligenceData?.dailyBrief}
        summary={intelligenceData?.summary}
        isLoading={isIntelligenceLoading}
      />

      {/* 3. Executive Action Center & Prioritized Risk Queue */}
      <ExecutiveRiskCenter
        alerts={intelligenceData?.risks || executiveData?.riskCenterAlerts || []}
        opportunities={intelligenceData?.opportunities || []}
        isLoading={isLoading}
      />

      <ManagementIntelligenceCard
        intelligence={intelligenceData?.managementIntelligence}
        isLoading={isIntelligenceLoading}
      />


      {/* 3. High-Velocity KPI Overview */}
      <StatsOverview
        kpis={executiveData?.kpis}
        isLoading={isLoading}
      />

      {/* 4. Strategic Intelligence Grid: Financial & Academic Performance */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <FinancialIntelligenceCard
          financial={executiveData?.financialIntelligence}
          financeKpi={executiveData?.kpis?.finance}
          isLoading={isLoading}
        />
        <AcademicIntelligenceCard
          academic={executiveData?.academicIntelligence}
          academicKpi={executiveData?.kpis?.academic}
          isLoading={isLoading}
        />
      </div>

      {/* 5. Campus Operations & Academic Calendar Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <CalendarWidget />
        </div>
        <div className="space-y-6">
          <OperationalTelemetryCard
            operations={executiveData?.operationalTelemetry}
            isLoading={isLoading}
          />
        </div>
      </div>
    </div>
  );
}
