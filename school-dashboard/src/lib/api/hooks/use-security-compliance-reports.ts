import { useQuery } from '@tanstack/react-query';
import { securityComplianceReportsApi } from '../security-compliance-reports';
import type { SecurityComplianceOverviewQueryDto } from '@/types/security-compliance-reports';

export const securityComplianceReportKeys = {
  all: ['security-compliance-reports'] as const,
  overview: {
    all: () => [...securityComplianceReportKeys.all, 'overview'] as const,
    summary: (filters: SecurityComplianceOverviewQueryDto) =>
      [...securityComplianceReportKeys.overview.all(), 'summary', filters] as const,
    trend: (filters: SecurityComplianceOverviewQueryDto) =>
      [...securityComplianceReportKeys.overview.all(), 'trend', filters] as const,
    breakdown: (filters: SecurityComplianceOverviewQueryDto) =>
      [...securityComplianceReportKeys.overview.all(), 'breakdown', filters] as const,
    details: (filters: SecurityComplianceOverviewQueryDto) =>
      [...securityComplianceReportKeys.overview.all(), 'details', filters] as const,
  },
  operational: {
    all: () => [...securityComplianceReportKeys.all, 'operational'] as const,
    actionQueue: (filters: SecurityComplianceOverviewQueryDto) =>
      [...securityComplianceReportKeys.operational.all(), 'action-queue', filters] as const,
    actorInvestigations: (filters: SecurityComplianceOverviewQueryDto) =>
      [...securityComplianceReportKeys.operational.all(), 'actor-investigations', filters] as const,
    ipInvestigations: (filters: SecurityComplianceOverviewQueryDto) =>
      [...securityComplianceReportKeys.operational.all(), 'ip-investigations', filters] as const,
    policyRecurrence: (filters: SecurityComplianceOverviewQueryDto) =>
      [...securityComplianceReportKeys.operational.all(), 'policy-recurrence', filters] as const,
    suspiciousActors: (filters: SecurityComplianceOverviewQueryDto) =>
      [...securityComplianceReportKeys.operational.all(), 'suspicious-actors', filters] as const,
    suspiciousIps: (filters: SecurityComplianceOverviewQueryDto) =>
      [...securityComplianceReportKeys.operational.all(), 'suspicious-ips', filters] as const,
    actorDetail: (actorId: string, filters: SecurityComplianceOverviewQueryDto) =>
      [...securityComplianceReportKeys.operational.all(), 'actor-detail', actorId, filters] as const,
    ipDetail: (sourceIp: string, filters: SecurityComplianceOverviewQueryDto) =>
      [...securityComplianceReportKeys.operational.all(), 'ip-detail', sourceIp, filters] as const,
  },
};

export function useSecurityComplianceOverview(filters: SecurityComplianceOverviewQueryDto) {
  return useQuery({
    queryKey: securityComplianceReportKeys.overview.summary(filters),
    queryFn: () => securityComplianceReportsApi.getOverview(filters).then((res) => res.data),
    enabled: Boolean(filters.dateFrom && filters.dateTo),
    staleTime: 60_000,
  });
}

export function useSecurityComplianceOverviewTrend(filters: SecurityComplianceOverviewQueryDto) {
  return useQuery({
    queryKey: securityComplianceReportKeys.overview.trend(filters),
    queryFn: () => securityComplianceReportsApi.getOverviewTrend(filters).then((res) => res.data),
    enabled: Boolean(filters.dateFrom && filters.dateTo),
    staleTime: 60_000,
  });
}

export function useSecurityComplianceOverviewBreakdown(filters: SecurityComplianceOverviewQueryDto) {
  return useQuery({
    queryKey: securityComplianceReportKeys.overview.breakdown(filters),
    queryFn: () => securityComplianceReportsApi.getOverviewBreakdown(filters).then((res) => res.data),
    enabled: Boolean(filters.dateFrom && filters.dateTo),
    staleTime: 60_000,
  });
}

export function useSecurityComplianceOverviewDetails(filters: SecurityComplianceOverviewQueryDto) {
  return useQuery({
    queryKey: securityComplianceReportKeys.overview.details(filters),
    queryFn: () => securityComplianceReportsApi.getOverviewDetails(filters).then((res) => res.data),
    enabled: Boolean(filters.dateFrom && filters.dateTo),
    staleTime: 60_000,
  });
}

export function useSecurityComplianceActionQueue(filters: SecurityComplianceOverviewQueryDto) {
  return useQuery({
    queryKey: securityComplianceReportKeys.operational.actionQueue(filters),
    queryFn: () => securityComplianceReportsApi.getActionQueue(filters).then((res) => res.data),
    enabled: Boolean(filters.dateFrom && filters.dateTo),
    staleTime: 60_000,
  });
}

export function useSecurityComplianceActorInvestigations(
  filters: SecurityComplianceOverviewQueryDto,
) {
  return useQuery({
    queryKey: securityComplianceReportKeys.operational.actorInvestigations(filters),
    queryFn: () =>
      securityComplianceReportsApi.getActorInvestigations(filters).then((res) => res.data),
    enabled: Boolean(filters.dateFrom && filters.dateTo),
    staleTime: 60_000,
  });
}

export function useSecurityComplianceIpInvestigations(filters: SecurityComplianceOverviewQueryDto) {
  return useQuery({
    queryKey: securityComplianceReportKeys.operational.ipInvestigations(filters),
    queryFn: () =>
      securityComplianceReportsApi.getIpInvestigations(filters).then((res) => res.data),
    enabled: Boolean(filters.dateFrom && filters.dateTo),
    staleTime: 60_000,
  });
}

export function useSecurityCompliancePolicyRecurrence(
  filters: SecurityComplianceOverviewQueryDto,
) {
  return useQuery({
    queryKey: securityComplianceReportKeys.operational.policyRecurrence(filters),
    queryFn: () => securityComplianceReportsApi.getPolicyRecurrence(filters).then((res) => res.data),
    enabled: Boolean(filters.dateFrom && filters.dateTo),
    staleTime: 60_000,
  });
}

export function useSecurityComplianceSuspiciousActorsFollowUp(
  filters: SecurityComplianceOverviewQueryDto,
) {
  return useQuery({
    queryKey: securityComplianceReportKeys.operational.suspiciousActors(filters),
    queryFn: () =>
      securityComplianceReportsApi.getSuspiciousActorsFollowUp(filters).then((res) => res.data),
    enabled: Boolean(filters.dateFrom && filters.dateTo),
    staleTime: 60_000,
  });
}

export function useSecurityComplianceSuspiciousIpsFollowUp(
  filters: SecurityComplianceOverviewQueryDto,
) {
  return useQuery({
    queryKey: securityComplianceReportKeys.operational.suspiciousIps(filters),
    queryFn: () =>
      securityComplianceReportsApi.getSuspiciousIpsFollowUp(filters).then((res) => res.data),
    enabled: Boolean(filters.dateFrom && filters.dateTo),
    staleTime: 60_000,
  });
}

export function useSecurityComplianceActorDetail(
  actorId: string | undefined,
  filters: SecurityComplianceOverviewQueryDto,
) {
  return useQuery({
    queryKey: securityComplianceReportKeys.operational.actorDetail(actorId || '', filters),
    queryFn: () =>
      securityComplianceReportsApi.getActorDetail(actorId as string, filters).then((res) => res.data),
    enabled: Boolean(actorId && filters.dateFrom && filters.dateTo),
    staleTime: 60_000,
  });
}

export function useSecurityComplianceIpDetail(
  sourceIp: string | undefined,
  filters: SecurityComplianceOverviewQueryDto,
) {
  return useQuery({
    queryKey: securityComplianceReportKeys.operational.ipDetail(sourceIp || '', filters),
    queryFn: () =>
      securityComplianceReportsApi.getIpDetail(sourceIp as string, filters).then((res) => res.data),
    enabled: Boolean(sourceIp && filters.dateFrom && filters.dateTo),
    staleTime: 60_000,
  });
}
