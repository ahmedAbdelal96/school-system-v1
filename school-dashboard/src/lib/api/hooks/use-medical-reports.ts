import { useQuery } from '@tanstack/react-query';
import { medicalReportsApi } from '../medical-reports';
import type { MedicalOverviewQueryDto } from '@/types/medical-reports';

export const medicalReportKeys = {
  all: ['medical-reports'] as const,
  overview: {
    all: () => [...medicalReportKeys.all, 'overview'] as const,
    summary: (filters: MedicalOverviewQueryDto) =>
      [...medicalReportKeys.overview.all(), 'summary', filters] as const,
    trend: (filters: MedicalOverviewQueryDto) =>
      [...medicalReportKeys.overview.all(), 'trend', filters] as const,
    breakdown: (filters: MedicalOverviewQueryDto) =>
      [...medicalReportKeys.overview.all(), 'breakdown', filters] as const,
    details: (filters: MedicalOverviewQueryDto) =>
      [...medicalReportKeys.overview.all(), 'details', filters] as const,
  },
  operational: {
    all: () => [...medicalReportKeys.all, 'operational'] as const,
    actionQueue: (filters: MedicalOverviewQueryDto) =>
      [...medicalReportKeys.operational.all(), 'action-queue', filters] as const,
    highRiskStudents: (filters: MedicalOverviewQueryDto) =>
      [...medicalReportKeys.operational.all(), 'high-risk-students', filters] as const,
    conditionFollowUp: (filters: MedicalOverviewQueryDto) =>
      [...medicalReportKeys.operational.all(), 'condition-follow-up', filters] as const,
    recurringIncident: (filters: MedicalOverviewQueryDto) =>
      [...medicalReportKeys.operational.all(), 'recurring-incident', filters] as const,
    severityTrend: (filters: MedicalOverviewQueryDto) =>
      [...medicalReportKeys.operational.all(), 'severity-trend', filters] as const,
    studentDetail: (studentId: string, filters: MedicalOverviewQueryDto) =>
      [...medicalReportKeys.operational.all(), 'student-detail', studentId, filters] as const,
  },
};

export function useMedicalOverview(filters: MedicalOverviewQueryDto) {
  return useQuery({
    queryKey: medicalReportKeys.overview.summary(filters),
    queryFn: () => medicalReportsApi.getOverview(filters).then((res) => res.data),
    enabled: Boolean(filters.dateFrom && filters.dateTo),
    staleTime: 60_000,
  });
}

export function useMedicalOverviewTrend(filters: MedicalOverviewQueryDto) {
  return useQuery({
    queryKey: medicalReportKeys.overview.trend(filters),
    queryFn: () => medicalReportsApi.getOverviewTrend(filters).then((res) => res.data),
    enabled: Boolean(filters.dateFrom && filters.dateTo),
    staleTime: 60_000,
  });
}

export function useMedicalOverviewBreakdown(filters: MedicalOverviewQueryDto) {
  return useQuery({
    queryKey: medicalReportKeys.overview.breakdown(filters),
    queryFn: () => medicalReportsApi.getOverviewBreakdown(filters).then((res) => res.data),
    enabled: Boolean(filters.dateFrom && filters.dateTo),
    staleTime: 60_000,
  });
}

export function useMedicalOverviewDetails(filters: MedicalOverviewQueryDto) {
  return useQuery({
    queryKey: medicalReportKeys.overview.details(filters),
    queryFn: () => medicalReportsApi.getOverviewDetails(filters).then((res) => res.data),
    enabled: Boolean(filters.dateFrom && filters.dateTo),
    staleTime: 60_000,
  });
}

export function useMedicalActionQueue(filters: MedicalOverviewQueryDto) {
  return useQuery({
    queryKey: medicalReportKeys.operational.actionQueue(filters),
    queryFn: () => medicalReportsApi.getActionQueue(filters).then((res) => res.data),
    enabled: Boolean(filters.dateFrom && filters.dateTo),
    staleTime: 60_000,
  });
}

export function useMedicalHighRiskStudents(filters: MedicalOverviewQueryDto) {
  return useQuery({
    queryKey: medicalReportKeys.operational.highRiskStudents(filters),
    queryFn: () => medicalReportsApi.getHighRiskStudents(filters).then((res) => res.data),
    enabled: Boolean(filters.dateFrom && filters.dateTo),
    staleTime: 60_000,
  });
}

export function useMedicalConditionFollowUp(filters: MedicalOverviewQueryDto) {
  return useQuery({
    queryKey: medicalReportKeys.operational.conditionFollowUp(filters),
    queryFn: () => medicalReportsApi.getConditionFollowUp(filters).then((res) => res.data),
    enabled: Boolean(filters.dateFrom && filters.dateTo),
    staleTime: 60_000,
  });
}

export function useMedicalRecurringIncidentFollowUp(filters: MedicalOverviewQueryDto) {
  return useQuery({
    queryKey: medicalReportKeys.operational.recurringIncident(filters),
    queryFn: () => medicalReportsApi.getRecurringIncidentFollowUp(filters).then((res) => res.data),
    enabled: Boolean(filters.dateFrom && filters.dateTo),
    staleTime: 60_000,
  });
}

export function useMedicalSeverityTrend(filters: MedicalOverviewQueryDto) {
  return useQuery({
    queryKey: medicalReportKeys.operational.severityTrend(filters),
    queryFn: () => medicalReportsApi.getSeverityTrend(filters).then((res) => res.data),
    enabled: Boolean(filters.dateFrom && filters.dateTo),
    staleTime: 60_000,
  });
}

export function useMedicalOperationalStudentDetail(
  studentId: string | undefined,
  filters: MedicalOverviewQueryDto,
) {
  return useQuery({
    queryKey: medicalReportKeys.operational.studentDetail(studentId || '', filters),
    queryFn: () =>
      medicalReportsApi.getOperationalStudentDetail(studentId as string, filters).then((res) => res.data),
    enabled: Boolean(studentId && filters.dateFrom && filters.dateTo),
    staleTime: 60_000,
  });
}
