import { useQuery } from '@tanstack/react-query';
import { engagementReportsApi } from '../engagement-reports';
import type { EngagementOverviewQueryDto } from '@/types/engagement-reports';

export const engagementReportKeys = {
  all: ['engagement-reports'] as const,
  overview: {
    all: () => [...engagementReportKeys.all, 'overview'] as const,
    summary: (filters: EngagementOverviewQueryDto) =>
      [...engagementReportKeys.overview.all(), 'summary', filters] as const,
    trend: (filters: EngagementOverviewQueryDto) =>
      [...engagementReportKeys.overview.all(), 'trend', filters] as const,
    breakdown: (filters: EngagementOverviewQueryDto) =>
      [...engagementReportKeys.overview.all(), 'breakdown', filters] as const,
    details: (filters: EngagementOverviewQueryDto) =>
      [...engagementReportKeys.overview.all(), 'details', filters] as const,
  },
};

export function useEngagementOverview(filters: EngagementOverviewQueryDto) {
  return useQuery({
    queryKey: engagementReportKeys.overview.summary(filters),
    queryFn: () => engagementReportsApi.getOverview(filters).then((res) => res.data),
    enabled: Boolean(filters.dateFrom && filters.dateTo),
    staleTime: 60_000,
  });
}

export function useEngagementOverviewTrend(filters: EngagementOverviewQueryDto) {
  return useQuery({
    queryKey: engagementReportKeys.overview.trend(filters),
    queryFn: () => engagementReportsApi.getOverviewTrend(filters).then((res) => res.data),
    enabled: Boolean(filters.dateFrom && filters.dateTo),
    staleTime: 60_000,
  });
}

export function useEngagementOverviewBreakdown(filters: EngagementOverviewQueryDto) {
  return useQuery({
    queryKey: engagementReportKeys.overview.breakdown(filters),
    queryFn: () => engagementReportsApi.getOverviewBreakdown(filters).then((res) => res.data),
    enabled: Boolean(filters.dateFrom && filters.dateTo),
    staleTime: 60_000,
  });
}

export function useEngagementOverviewDetails(filters: EngagementOverviewQueryDto) {
  return useQuery({
    queryKey: engagementReportKeys.overview.details(filters),
    queryFn: () => engagementReportsApi.getOverviewDetails(filters).then((res) => res.data),
    enabled: Boolean(filters.dateFrom && filters.dateTo),
    staleTime: 60_000,
  });
}