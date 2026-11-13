import { useQuery } from '@tanstack/react-query';
import { transportReportsApi } from '../transport-reports';
import type { TransportOverviewQueryDto } from '@/types/transport-reports';

export const transportReportKeys = {
  all: ['transport-reports'] as const,
  overview: {
    all: () => [...transportReportKeys.all, 'overview'] as const,
    summary: (filters: TransportOverviewQueryDto) =>
      [...transportReportKeys.overview.all(), 'summary', filters] as const,
    trend: (filters: TransportOverviewQueryDto) =>
      [...transportReportKeys.overview.all(), 'trend', filters] as const,
    breakdown: (filters: TransportOverviewQueryDto) =>
      [...transportReportKeys.overview.all(), 'breakdown', filters] as const,
    details: (filters: TransportOverviewQueryDto) =>
      [...transportReportKeys.overview.all(), 'details', filters] as const,
  },
  operational: {
    all: () => [...transportReportKeys.all, 'operational'] as const,
    actionQueue: (filters: TransportOverviewQueryDto) =>
      [...transportReportKeys.operational.all(), 'action-queue', filters] as const,
    routeReliability: (filters: TransportOverviewQueryDto) =>
      [...transportReportKeys.operational.all(), 'route-reliability', filters] as const,
    capacityStress: (filters: TransportOverviewQueryDto) =>
      [...transportReportKeys.operational.all(), 'capacity-stress', filters] as const,
    missingAssignments: (filters: TransportOverviewQueryDto) =>
      [...transportReportKeys.operational.all(), 'missing-assignments', filters] as const,
    punctualityIncidents: (filters: TransportOverviewQueryDto) =>
      [...transportReportKeys.operational.all(), 'punctuality-incidents', filters] as const,
    detail: (routeId: string, filters: TransportOverviewQueryDto) =>
      [...transportReportKeys.operational.all(), 'detail', routeId, filters] as const,
  },
};

export function useTransportOverview(filters: TransportOverviewQueryDto) {
  return useQuery({
    queryKey: transportReportKeys.overview.summary(filters),
    queryFn: () => transportReportsApi.getOverview(filters).then((res) => res.data),
    enabled: Boolean(filters.dateFrom && filters.dateTo),
    staleTime: 60_000,
  });
}

export function useTransportOverviewTrend(filters: TransportOverviewQueryDto) {
  return useQuery({
    queryKey: transportReportKeys.overview.trend(filters),
    queryFn: () => transportReportsApi.getOverviewTrend(filters).then((res) => res.data),
    enabled: Boolean(filters.dateFrom && filters.dateTo),
    staleTime: 60_000,
  });
}

export function useTransportOverviewBreakdown(filters: TransportOverviewQueryDto) {
  return useQuery({
    queryKey: transportReportKeys.overview.breakdown(filters),
    queryFn: () => transportReportsApi.getOverviewBreakdown(filters).then((res) => res.data),
    enabled: Boolean(filters.dateFrom && filters.dateTo),
    staleTime: 60_000,
  });
}

export function useTransportOverviewDetails(filters: TransportOverviewQueryDto) {
  return useQuery({
    queryKey: transportReportKeys.overview.details(filters),
    queryFn: () => transportReportsApi.getOverviewDetails(filters).then((res) => res.data),
    enabled: Boolean(filters.dateFrom && filters.dateTo),
    staleTime: 60_000,
  });
}

export function useTransportActionQueue(filters: TransportOverviewQueryDto) {
  return useQuery({
    queryKey: transportReportKeys.operational.actionQueue(filters),
    queryFn: () => transportReportsApi.getActionQueue(filters).then((res) => res.data),
    enabled: Boolean(filters.dateFrom && filters.dateTo),
    staleTime: 60_000,
  });
}

export function useTransportRouteReliability(filters: TransportOverviewQueryDto) {
  return useQuery({
    queryKey: transportReportKeys.operational.routeReliability(filters),
    queryFn: () => transportReportsApi.getRouteReliability(filters).then((res) => res.data),
    enabled: Boolean(filters.dateFrom && filters.dateTo),
    staleTime: 60_000,
  });
}

export function useTransportCapacityStress(filters: TransportOverviewQueryDto) {
  return useQuery({
    queryKey: transportReportKeys.operational.capacityStress(filters),
    queryFn: () => transportReportsApi.getCapacityStress(filters).then((res) => res.data),
    enabled: Boolean(filters.dateFrom && filters.dateTo),
    staleTime: 60_000,
  });
}

export function useTransportMissingAssignments(filters: TransportOverviewQueryDto) {
  return useQuery({
    queryKey: transportReportKeys.operational.missingAssignments(filters),
    queryFn: () => transportReportsApi.getMissingAssignments(filters).then((res) => res.data),
    enabled: Boolean(filters.dateFrom && filters.dateTo),
    staleTime: 60_000,
  });
}

export function useTransportPunctualityIncidents(filters: TransportOverviewQueryDto) {
  return useQuery({
    queryKey: transportReportKeys.operational.punctualityIncidents(filters),
    queryFn: () => transportReportsApi.getPunctualityIncidents(filters).then((res) => res.data),
    enabled: Boolean(filters.dateFrom && filters.dateTo),
    staleTime: 60_000,
  });
}

export function useTransportOperationalDetail(
  routeId: string | undefined,
  filters: TransportOverviewQueryDto,
) {
  return useQuery({
    queryKey: transportReportKeys.operational.detail(routeId || '', filters),
    queryFn: () => transportReportsApi.getOperationalDetail(routeId as string, filters).then((res) => res.data),
    enabled: Boolean(routeId && filters.dateFrom && filters.dateTo),
    staleTime: 60_000,
  });
}
