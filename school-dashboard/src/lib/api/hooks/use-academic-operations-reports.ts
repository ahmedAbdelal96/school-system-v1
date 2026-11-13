import { useQuery } from '@tanstack/react-query';
import { academicOperationsReportsApi } from '../academic-operations-reports';
import type { AcademicOperationsOverviewQueryDto } from '@/types/academic-operations-reports';

export const academicOperationsReportKeys = {
  all: ['academic-operations-reports'] as const,
  overview: {
    all: () => [...academicOperationsReportKeys.all, 'overview'] as const,
    summary: (filters: AcademicOperationsOverviewQueryDto) =>
      [...academicOperationsReportKeys.overview.all(), 'summary', filters] as const,
    trend: (filters: AcademicOperationsOverviewQueryDto) =>
      [...academicOperationsReportKeys.overview.all(), 'trend', filters] as const,
    breakdown: (filters: AcademicOperationsOverviewQueryDto) =>
      [...academicOperationsReportKeys.overview.all(), 'breakdown', filters] as const,
    details: (filters: AcademicOperationsOverviewQueryDto) =>
      [...academicOperationsReportKeys.overview.all(), 'details', filters] as const,
  },
};

export function useAcademicOperationsOverview(filters: AcademicOperationsOverviewQueryDto) {
  return useQuery({
    queryKey: academicOperationsReportKeys.overview.summary(filters),
    queryFn: () => academicOperationsReportsApi.getOverview(filters).then((res) => res.data),
    enabled: Boolean(filters.dateFrom && filters.dateTo),
    staleTime: 60_000,
  });
}

export function useAcademicOperationsOverviewTrend(
  filters: AcademicOperationsOverviewQueryDto,
) {
  return useQuery({
    queryKey: academicOperationsReportKeys.overview.trend(filters),
    queryFn: () => academicOperationsReportsApi.getOverviewTrend(filters).then((res) => res.data),
    enabled: Boolean(filters.dateFrom && filters.dateTo),
    staleTime: 60_000,
  });
}

export function useAcademicOperationsOverviewBreakdown(
  filters: AcademicOperationsOverviewQueryDto,
) {
  return useQuery({
    queryKey: academicOperationsReportKeys.overview.breakdown(filters),
    queryFn: () =>
      academicOperationsReportsApi.getOverviewBreakdown(filters).then((res) => res.data),
    enabled: Boolean(filters.dateFrom && filters.dateTo),
    staleTime: 60_000,
  });
}

export function useAcademicOperationsOverviewDetails(
  filters: AcademicOperationsOverviewQueryDto,
) {
  return useQuery({
    queryKey: academicOperationsReportKeys.overview.details(filters),
    queryFn: () => academicOperationsReportsApi.getOverviewDetails(filters).then((res) => res.data),
    enabled: Boolean(filters.dateFrom && filters.dateTo),
    staleTime: 60_000,
  });
}
