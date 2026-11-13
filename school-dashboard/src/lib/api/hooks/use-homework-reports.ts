import { useQuery } from '@tanstack/react-query';
import { homeworkReportsApi } from '../homework-reports';
import type { HomeworkOverviewQueryDto } from '@/types/homework-reports';

export const homeworkReportKeys = {
  all: ['homework-reports'] as const,
  overview: {
    all: () => [...homeworkReportKeys.all, 'overview'] as const,
    summary: (filters: HomeworkOverviewQueryDto) =>
      [...homeworkReportKeys.overview.all(), 'summary', filters] as const,
    trend: (filters: HomeworkOverviewQueryDto) =>
      [...homeworkReportKeys.overview.all(), 'trend', filters] as const,
    breakdown: (filters: HomeworkOverviewQueryDto) =>
      [...homeworkReportKeys.overview.all(), 'breakdown', filters] as const,
    assignments: (filters: HomeworkOverviewQueryDto) =>
      [...homeworkReportKeys.overview.all(), 'assignments', filters] as const,
  },
  operational: {
    all: () => [...homeworkReportKeys.all, 'operational'] as const,
    gradingBacklog: (filters: HomeworkOverviewQueryDto) =>
      [...homeworkReportKeys.operational.all(), 'grading-backlog', filters] as const,
    assignmentBacklog: (filters: HomeworkOverviewQueryDto) =>
      [...homeworkReportKeys.operational.all(), 'assignment-backlog', filters] as const,
    teacherDrilldown: (filters: HomeworkOverviewQueryDto) =>
      [...homeworkReportKeys.operational.all(), 'teacher-drilldown', filters] as const,
    studentSummary: (filters: HomeworkOverviewQueryDto) =>
      [...homeworkReportKeys.operational.all(), 'student-summary', filters] as const,
    studentDetail: (studentId: string, filters: HomeworkOverviewQueryDto) =>
      [...homeworkReportKeys.operational.all(), 'student-detail', studentId, filters] as const,
    riskFollowUp: (filters: HomeworkOverviewQueryDto) =>
      [...homeworkReportKeys.operational.all(), 'risk-follow-up', filters] as const,
  },
};

export function useHomeworkOverview(filters: HomeworkOverviewQueryDto) {
  return useQuery({
    queryKey: homeworkReportKeys.overview.summary(filters),
    queryFn: () => homeworkReportsApi.getOverview(filters).then((res) => res.data),
    enabled: Boolean(filters.dateFrom && filters.dateTo),
    staleTime: 60_000,
  });
}

export function useHomeworkOverviewTrend(filters: HomeworkOverviewQueryDto) {
  return useQuery({
    queryKey: homeworkReportKeys.overview.trend(filters),
    queryFn: () => homeworkReportsApi.getOverviewTrend(filters).then((res) => res.data),
    enabled: Boolean(filters.dateFrom && filters.dateTo),
    staleTime: 60_000,
  });
}

export function useHomeworkOverviewBreakdown(filters: HomeworkOverviewQueryDto) {
  return useQuery({
    queryKey: homeworkReportKeys.overview.breakdown(filters),
    queryFn: () => homeworkReportsApi.getOverviewBreakdown(filters).then((res) => res.data),
    enabled: Boolean(filters.dateFrom && filters.dateTo),
    staleTime: 60_000,
  });
}

export function useHomeworkOverviewAssignments(filters: HomeworkOverviewQueryDto) {
  return useQuery({
    queryKey: homeworkReportKeys.overview.assignments(filters),
    queryFn: () => homeworkReportsApi.getOverviewAssignments(filters).then((res) => res.data),
    enabled: Boolean(filters.dateFrom && filters.dateTo),
    staleTime: 60_000,
  });
}

export function useHomeworkGradingBacklog(filters: HomeworkOverviewQueryDto) {
  return useQuery({
    queryKey: homeworkReportKeys.operational.gradingBacklog(filters),
    queryFn: () => homeworkReportsApi.getGradingBacklog(filters).then((res) => res.data),
    enabled: Boolean(filters.dateFrom && filters.dateTo),
    staleTime: 60_000,
  });
}

export function useHomeworkAssignmentBacklog(filters: HomeworkOverviewQueryDto) {
  return useQuery({
    queryKey: homeworkReportKeys.operational.assignmentBacklog(filters),
    queryFn: () => homeworkReportsApi.getAssignmentBacklog(filters).then((res) => res.data),
    enabled: Boolean(filters.dateFrom && filters.dateTo),
    staleTime: 60_000,
  });
}

export function useHomeworkTeacherDrilldown(filters: HomeworkOverviewQueryDto) {
  return useQuery({
    queryKey: homeworkReportKeys.operational.teacherDrilldown(filters),
    queryFn: () => homeworkReportsApi.getTeacherDrilldown(filters).then((res) => res.data),
    enabled: Boolean(filters.dateFrom && filters.dateTo),
    staleTime: 60_000,
  });
}

export function useHomeworkStudentSummary(filters: HomeworkOverviewQueryDto) {
  return useQuery({
    queryKey: homeworkReportKeys.operational.studentSummary(filters),
    queryFn: () => homeworkReportsApi.getStudentSummary(filters).then((res) => res.data),
    enabled: Boolean(filters.dateFrom && filters.dateTo),
    staleTime: 60_000,
  });
}

export function useHomeworkStudentDetail(studentId: string | undefined, filters: HomeworkOverviewQueryDto) {
  return useQuery({
    queryKey: homeworkReportKeys.operational.studentDetail(studentId || '', filters),
    queryFn: () => homeworkReportsApi.getStudentDetail(studentId as string, filters).then((res) => res.data),
    enabled: Boolean(studentId && filters.dateFrom && filters.dateTo),
    staleTime: 60_000,
  });
}

export function useHomeworkRiskFollowUp(filters: HomeworkOverviewQueryDto) {
  return useQuery({
    queryKey: homeworkReportKeys.operational.riskFollowUp(filters),
    queryFn: () => homeworkReportsApi.getRiskFollowUp(filters).then((res) => res.data),
    enabled: Boolean(filters.dateFrom && filters.dateTo),
    staleTime: 60_000,
  });
}
