import { useQuery } from '@tanstack/react-query';
import { examsReportsApi } from '../exams-reports';
import type {
  ExamOverviewQueryDto,
  ExamPerformanceQueryDto,
  StudentExamReportQueryDto,
} from '@/types/exams-reports';

export const examsReportKeys = {
  all: ['exams-reports'] as const,
  overview: {
    all: () => [...examsReportKeys.all, 'overview'] as const,
    summary: (filters: ExamOverviewQueryDto) =>
      [...examsReportKeys.overview.all(), 'summary', filters] as const,
    trend: (filters: ExamOverviewQueryDto) =>
      [...examsReportKeys.overview.all(), 'trend', filters] as const,
    breakdown: (filters: ExamOverviewQueryDto) =>
      [...examsReportKeys.overview.all(), 'breakdown', filters] as const,
  },
  performance: {
    all: () => [...examsReportKeys.all, 'performance'] as const,
    classes: (filters: ExamPerformanceQueryDto) =>
      [...examsReportKeys.performance.all(), 'classes', filters] as const,
    subjects: (filters: ExamPerformanceQueryDto) =>
      [...examsReportKeys.performance.all(), 'subjects', filters] as const,
  },
  student: {
    all: () => [...examsReportKeys.all, 'student'] as const,
    summary: (studentId: string, filters: StudentExamReportQueryDto) =>
      [...examsReportKeys.student.all(), studentId, 'summary', filters] as const,
    trend: (studentId: string, filters: StudentExamReportQueryDto) =>
      [...examsReportKeys.student.all(), studentId, 'trend', filters] as const,
    history: (studentId: string, filters: StudentExamReportQueryDto) =>
      [...examsReportKeys.student.all(), studentId, 'history', filters] as const,
  },
};

export function useExamsOverviewSummary(filters: ExamOverviewQueryDto) {
  return useQuery({
    queryKey: examsReportKeys.overview.summary(filters),
    queryFn: () => examsReportsApi.getOverviewSummary(filters).then((res) => res.data),
    enabled: Boolean(filters.dateFrom && filters.dateTo),
    staleTime: 60_000,
  });
}

export function useExamsOverviewTrend(filters: ExamOverviewQueryDto) {
  return useQuery({
    queryKey: examsReportKeys.overview.trend(filters),
    queryFn: () => examsReportsApi.getOverviewTrend(filters).then((res) => res.data),
    enabled: Boolean(filters.dateFrom && filters.dateTo),
    staleTime: 60_000,
  });
}

export function useExamsOverviewBreakdown(filters: ExamOverviewQueryDto) {
  return useQuery({
    queryKey: examsReportKeys.overview.breakdown(filters),
    queryFn: () => examsReportsApi.getOverviewBreakdown(filters).then((res) => res.data),
    enabled: Boolean(filters.dateFrom && filters.dateTo),
    staleTime: 60_000,
  });
}

export function useClassExamPerformanceSummary(filters: ExamPerformanceQueryDto) {
  return useQuery({
    queryKey: examsReportKeys.performance.classes(filters),
    queryFn: () => examsReportsApi.getClassPerformanceSummary(filters).then((res) => res.data),
    enabled: Boolean(filters.dateFrom && filters.dateTo),
    staleTime: 60_000,
  });
}

export function useSubjectExamPerformanceSummary(filters: ExamPerformanceQueryDto) {
  return useQuery({
    queryKey: examsReportKeys.performance.subjects(filters),
    queryFn: () => examsReportsApi.getSubjectPerformanceSummary(filters).then((res) => res.data),
    enabled: Boolean(filters.dateFrom && filters.dateTo),
    staleTime: 60_000,
  });
}

export function useStudentExamSummary(studentId: string, filters: StudentExamReportQueryDto) {
  return useQuery({
    queryKey: examsReportKeys.student.summary(studentId, filters),
    queryFn: () => examsReportsApi.getStudentExamSummary(studentId, filters).then((res) => res.data),
    enabled: Boolean(studentId && filters.dateFrom && filters.dateTo),
    staleTime: 60_000,
  });
}

export function useStudentExamTrend(studentId: string, filters: StudentExamReportQueryDto) {
  return useQuery({
    queryKey: examsReportKeys.student.trend(studentId, filters),
    queryFn: () => examsReportsApi.getStudentExamTrend(studentId, filters).then((res) => res.data),
    enabled: Boolean(studentId && filters.dateFrom && filters.dateTo),
    staleTime: 60_000,
  });
}

export function useStudentExamHistory(studentId: string, filters: StudentExamReportQueryDto) {
  return useQuery({
    queryKey: examsReportKeys.student.history(studentId, filters),
    queryFn: () => examsReportsApi.getStudentExamHistory(studentId, filters).then((res) => res.data),
    enabled: Boolean(studentId && filters.dateFrom && filters.dateTo),
    staleTime: 60_000,
  });
}
