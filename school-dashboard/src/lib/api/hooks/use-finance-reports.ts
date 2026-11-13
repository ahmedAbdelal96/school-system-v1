import { useQuery } from '@tanstack/react-query';
import { financeReportsApi } from '../finance-reports';
import type { FinanceOverviewQueryDto } from '@/types/finance-reports';

export const financeReportsKeys = {
  all: ['finance-reports'] as const,
  overview: {
    all: () => [...financeReportsKeys.all, 'overview'] as const,
    summary: (filters: FinanceOverviewQueryDto) =>
      [...financeReportsKeys.overview.all(), 'summary', filters] as const,
    trend: (filters: FinanceOverviewQueryDto) =>
      [...financeReportsKeys.overview.all(), 'trend', filters] as const,
    breakdown: (filters: FinanceOverviewQueryDto) =>
      [...financeReportsKeys.overview.all(), 'breakdown', filters] as const,
    overdue: (filters: FinanceOverviewQueryDto) =>
      [...financeReportsKeys.overview.all(), 'overdue', filters] as const,
  },
  receivables: {
    all: () => [...financeReportsKeys.all, 'receivables'] as const,
    aging: (filters: FinanceOverviewQueryDto) =>
      [...financeReportsKeys.receivables.all(), 'aging', filters] as const,
    agingTrend: (filters: FinanceOverviewQueryDto) =>
      [...financeReportsKeys.receivables.all(), 'aging-trend', filters] as const,
    followUp: (filters: FinanceOverviewQueryDto) =>
      [...financeReportsKeys.receivables.all(), 'follow-up', filters] as const,
  },
  lifecycle: {
    trend: (filters: FinanceOverviewQueryDto) =>
      [...financeReportsKeys.all, 'lifecycle', 'trend', filters] as const,
  },
  impact: {
    summary: (filters: FinanceOverviewQueryDto) =>
      [...financeReportsKeys.all, 'impact', 'summary', filters] as const,
  },
  operations: {
    performance: (filters: FinanceOverviewQueryDto) =>
      [...financeReportsKeys.all, 'operations', 'performance', filters] as const,
  },
};

export function useFinanceOverview(filters: FinanceOverviewQueryDto) {
  return useQuery({
    queryKey: financeReportsKeys.overview.summary(filters),
    queryFn: () => financeReportsApi.getOverview(filters).then((res) => res.data),
    enabled: Boolean(filters.dateFrom && filters.dateTo),
    staleTime: 60_000,
  });
}

export function useFinanceTrend(filters: FinanceOverviewQueryDto) {
  return useQuery({
    queryKey: financeReportsKeys.overview.trend(filters),
    queryFn: () => financeReportsApi.getTrend(filters).then((res) => res.data),
    enabled: Boolean(filters.dateFrom && filters.dateTo),
    staleTime: 60_000,
  });
}

export function useFinanceBreakdown(filters: FinanceOverviewQueryDto) {
  return useQuery({
    queryKey: financeReportsKeys.overview.breakdown(filters),
    queryFn: () => financeReportsApi.getBreakdown(filters).then((res) => res.data),
    enabled: Boolean(filters.dateFrom && filters.dateTo),
    staleTime: 60_000,
  });
}

export function useFinanceOverdueSnapshot(filters: FinanceOverviewQueryDto) {
  return useQuery({
    queryKey: financeReportsKeys.overview.overdue(filters),
    queryFn: () => financeReportsApi.getOverdueSnapshot(filters).then((res) => res.data),
    enabled: Boolean(filters.dateFrom && filters.dateTo),
    staleTime: 60_000,
  });
}

export function useFinanceAgingBuckets(filters: FinanceOverviewQueryDto) {
  return useQuery({
    queryKey: financeReportsKeys.receivables.aging(filters),
    queryFn: () => financeReportsApi.getAgingBuckets(filters).then((res) => res.data),
    enabled: Boolean(filters.dateFrom && filters.dateTo),
    staleTime: 60_000,
  });
}

export function useFinanceAgingTrend(filters: FinanceOverviewQueryDto) {
  return useQuery({
    queryKey: financeReportsKeys.receivables.agingTrend(filters),
    queryFn: () => financeReportsApi.getAgingTrend(filters).then((res) => res.data),
    enabled: Boolean(filters.dateFrom && filters.dateTo),
    staleTime: 60_000,
  });
}

export function useFinanceOverdueFollowUp(filters: FinanceOverviewQueryDto) {
  return useQuery({
    queryKey: financeReportsKeys.receivables.followUp(filters),
    queryFn: () => financeReportsApi.getOverdueFollowUp(filters).then((res) => res.data),
    enabled: Boolean(filters.dateFrom && filters.dateTo),
    staleTime: 60_000,
  });
}

export function useFinanceLifecycleTrend(filters: FinanceOverviewQueryDto) {
  return useQuery({
    queryKey: financeReportsKeys.lifecycle.trend(filters),
    queryFn: () => financeReportsApi.getLifecycleTrend(filters).then((res) => res.data),
    enabled: Boolean(filters.dateFrom && filters.dateTo),
    staleTime: 60_000,
  });
}

export function useFinanceImpactSummary(filters: FinanceOverviewQueryDto) {
  return useQuery({
    queryKey: financeReportsKeys.impact.summary(filters),
    queryFn: () => financeReportsApi.getImpactSummary(filters).then((res) => res.data),
    enabled: Boolean(filters.dateFrom && filters.dateTo),
    staleTime: 60_000,
  });
}

export function useFinanceOperationsPerformance(filters: FinanceOverviewQueryDto) {
  return useQuery({
    queryKey: financeReportsKeys.operations.performance(filters),
    queryFn: () => financeReportsApi.getOperationsPerformance(filters).then((res) => res.data),
    enabled: Boolean(filters.dateFrom && filters.dateTo),
    staleTime: 60_000,
  });
}
