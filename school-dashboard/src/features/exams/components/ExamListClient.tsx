'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { useExamList } from '@/lib/api/hooks/use-exams';
import { ExamTable } from './ExamTable';
import { ExamFilters } from './ExamFilters';
import { ExamQueryDto } from '@/types/exam';
import ListKpiBar from '@/components/ui/kpi/ListKpiBar';
import { useModuleCounters } from '@/lib/api/hooks/use-counters';
import { getCounterValue } from '@/lib/kpi-utils';

export function ExamListClient() {
  const tCommon = useTranslations('common');
  const [filters, setFilters] = useState<ExamQueryDto>({
    page: 1,
    limit: 10,
  });

  const { data, isLoading } = useExamList(filters);
  const { data: countersSummary } = useModuleCounters('exams');
  const exams = data?.data || [];
  const meta = data?.meta;
  const counters = countersSummary?.counters;
  const totalFallback = meta?.total || exams.length;
  const upcomingFallback = exams.filter((item) => new Date(item.examDate) >= new Date()).length;
  const completedFallback = exams.filter((item) => new Date(item.examDate) < new Date()).length;
  const kpis = [
    {
      key: 'total',
      label: tCommon('kpis.totalExams'),
      value: getCounterValue(counters, 'total', totalFallback),
      tone: 'default' as const,
    },
    {
      key: 'upcoming',
      label: tCommon('kpis.upcoming'),
      value: getCounterValue(counters, 'upcoming', upcomingFallback),
      tone: 'warning' as const,
    },
    {
      key: 'completed',
      label: tCommon('kpis.completed'),
      value: getCounterValue(counters, 'completed', completedFallback),
      tone: 'success' as const,
    },
    {
      key: 'view',
      label: tCommon('kpis.currentView'),
      value: exams.length,
      tone: 'info' as const,
    },
  ];

  const handlePageChange = (page: number) => {
    setFilters((prev) => ({ ...prev, page }));
  };

  const handlePageSizeChange = (limit: number) => {
    setFilters((prev) => ({ ...prev, limit, page: 1 }));
  };

  return (
    <div className="space-y-6">
      <ListKpiBar items={kpis} loading={isLoading} />
      <ExamFilters filters={filters} onFilterChange={setFilters} />
      
      <ExamTable 
        data={exams} 
        loading={isLoading}
        pagination={meta}
        onPageChange={handlePageChange}
        onPageSizeChange={handlePageSizeChange}
        isAdmin={true}
      />
    </div>
  );
}
