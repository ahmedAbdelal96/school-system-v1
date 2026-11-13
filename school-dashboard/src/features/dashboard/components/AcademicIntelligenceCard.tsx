'use client';

import React from 'react';
import { useTranslations } from 'next-intl';
import { Award, BarChart3 } from 'lucide-react';
import {
  IntelligenceCard,
  DistributionBar,
  RankingList,
} from '@/components/dashboard/IntelligenceCard';
import type {
  ExecutiveAcademicIntelligence,
  ExecutiveKpiAcademic,
} from '@/types/dashboard';

interface AcademicIntelligenceCardProps {
  academic?: ExecutiveAcademicIntelligence;
  academicKpi?: ExecutiveKpiAcademic;
  isLoading?: boolean;
}

export function AcademicIntelligenceCard({
  academic,
  academicKpi,
  isLoading,
}: AcademicIntelligenceCardProps) {
  const t = useTranslations('dashboard');

  if (isLoading || !academic || !academicKpi) {
    return (
      <IntelligenceCard
        title={t('executive.academic.title')}
        subtitle={t('executive.academic.subtitle')}
        isLoading
      />
    );
  }

  const { byGradeLevel, gradeDistribution } = academic;

  const distributionSegments = [
    {
      label: t('executive.academic.excellent'),
      count: gradeDistribution.excellent,
      color: 'bg-emerald-500',
      textColor: 'text-emerald-700 dark:text-emerald-400',
    },
    {
      label: t('executive.academic.veryGood'),
      count: gradeDistribution.veryGood,
      color: 'bg-brand-500',
      textColor: 'text-brand-700 dark:text-brand-400',
    },
    {
      label: t('executive.academic.good'),
      count: gradeDistribution.good,
      color: 'bg-amber-500',
      textColor: 'text-amber-700 dark:text-amber-400',
    },
    {
      label: t('executive.academic.needsSupport'),
      count: gradeDistribution.needsSupport,
      color: 'bg-rose-500',
      textColor: 'text-rose-700 dark:text-rose-400',
    },
  ];

  const rankingItems = byGradeLevel.slice(0, 5).map((grade) => ({
    id: grade.gradeLevelId,
    title: grade.gradeLevelName,
    score: grade.averageScore,
    count: grade.studentCount,
  }));

  return (
    <IntelligenceCard
      title={t('executive.academic.title')}
      subtitle={t('executive.academic.subtitle')}
      icon={<Award className="h-4 w-4" />}
      iconBg="bg-purple-500/10"
      iconColor="text-purple-600 dark:text-purple-400"
      actionHref="/admin/gradebook"
      actionLabel={t('executive.academic.viewGradebook')}
    >
      {/* Distribution Curve Visualization */}
      <div className="space-y-3">
        <div className="flex items-center justify-between text-xs">
          <span className="font-bold text-text-secondary flex items-center gap-1.5">
            <BarChart3 className="h-3.5 w-3.5 text-brand-600" />
            {t('executive.academic.gradeDistribution')}
          </span>
        </div>
        <DistributionBar
          segments={distributionSegments}
          totalLabel={t('executive.academic.students')}
        />
      </div>

      {/* Grade Level Rankings */}
      <div className="space-y-3 pt-2">
        <h4 className="text-xs font-bold text-text-secondary">
          {t('executive.academic.gradeLevelRanking')}
        </h4>
        <RankingList
          items={rankingItems}
          emptyMessage="No assessment records recorded for current term"
        />
      </div>
    </IntelligenceCard>
  );
}

export default AcademicIntelligenceCard;
