import { useQuery } from '@tanstack/react-query';
import { libraryReportsApi } from '../library-reports';
import type { QueryLibraryOverviewDto } from '@/types/library-reports';

export const libraryReportKeys = {
  all: ['library-reports'] as const,
  overview: {
    all: () => [...libraryReportKeys.all, 'overview'] as const,
    summary: (filters: QueryLibraryOverviewDto) =>
      [...libraryReportKeys.overview.all(), 'summary', filters] as const,
    trend: (filters: QueryLibraryOverviewDto) =>
      [...libraryReportKeys.overview.all(), 'trend', filters] as const,
    breakdown: (filters: QueryLibraryOverviewDto) =>
      [...libraryReportKeys.overview.all(), 'breakdown', filters] as const,
    details: (filters: QueryLibraryOverviewDto) =>
      [...libraryReportKeys.overview.all(), 'details', filters] as const,
  },
};

export function useLibraryOverview(filters: QueryLibraryOverviewDto) {
  return useQuery({
    queryKey: libraryReportKeys.overview.summary(filters),
    queryFn: () => libraryReportsApi.getOverview(filters).then((res) => res.data),
    enabled: Boolean(filters.dateFrom && filters.dateTo),
    staleTime: 60_000,
  });
}

export function useLibraryOverviewTrend(filters: QueryLibraryOverviewDto) {
  return useQuery({
    queryKey: libraryReportKeys.overview.trend(filters),
    queryFn: () => libraryReportsApi.getOverviewTrend(filters).then((res) => res.data),
    enabled: Boolean(filters.dateFrom && filters.dateTo),
    staleTime: 60_000,
  });
}

export function useLibraryOverviewBreakdown(filters: QueryLibraryOverviewDto) {
  return useQuery({
    queryKey: libraryReportKeys.overview.breakdown(filters),
    queryFn: () => libraryReportsApi.getOverviewBreakdown(filters).then((res) => res.data),
    enabled: Boolean(filters.dateFrom && filters.dateTo),
    staleTime: 60_000,
  });
}

export function useLibraryOverviewDetails(filters: QueryLibraryOverviewDto) {
  return useQuery({
    queryKey: libraryReportKeys.overview.details(filters),
    queryFn: () => libraryReportsApi.getOverviewDetails(filters).then((res) => res.data),
    enabled: Boolean(filters.dateFrom && filters.dateTo),
    staleTime: 60_000,
  });
}
