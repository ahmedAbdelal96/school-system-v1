import httpClient from './http-client';
import type {
  ClassExamPerformanceSummaryResponse,
  ExamPerformanceQueryDto,
  StudentExamHistoryResponse,
  StudentExamReportQueryDto,
  StudentExamSummaryResponse,
  StudentExamTrendResponse,
  SubjectExamPerformanceSummaryResponse,
  ExamOverviewQueryDto,
  SchoolExamOverviewBreakdownResponse,
  SchoolExamOverviewResponse,
  SchoolExamOverviewTrendResponse,
} from '@/types/exams-reports';

const BASE_URL = '/exams-reports';

export const examsReportsApi = {
  getOverviewSummary: (params: ExamOverviewQueryDto) =>
    httpClient.get<SchoolExamOverviewResponse>(`${BASE_URL}/overview`, { params }),

  getOverviewTrend: (params: ExamOverviewQueryDto) =>
    httpClient.get<SchoolExamOverviewTrendResponse>(`${BASE_URL}/overview/trend`, {
      params,
    }),

  getOverviewBreakdown: (params: ExamOverviewQueryDto) =>
    httpClient.get<SchoolExamOverviewBreakdownResponse>(`${BASE_URL}/overview/breakdown`, {
      params,
    }),

  getClassPerformanceSummary: (params: ExamPerformanceQueryDto) =>
    httpClient.get<ClassExamPerformanceSummaryResponse>(`${BASE_URL}/performance/classes`, {
      params,
    }),

  getSubjectPerformanceSummary: (params: ExamPerformanceQueryDto) =>
    httpClient.get<SubjectExamPerformanceSummaryResponse>(`${BASE_URL}/performance/subjects`, {
      params,
    }),

  getStudentExamSummary: (studentId: string, params: StudentExamReportQueryDto) =>
    httpClient.get<StudentExamSummaryResponse>(`${BASE_URL}/students/${studentId}/summary`, {
      params,
    }),

  getStudentExamTrend: (studentId: string, params: StudentExamReportQueryDto) =>
    httpClient.get<StudentExamTrendResponse>(`${BASE_URL}/students/${studentId}/trend`, {
      params,
    }),

  getStudentExamHistory: (studentId: string, params: StudentExamReportQueryDto) =>
    httpClient.get<StudentExamHistoryResponse>(`${BASE_URL}/students/${studentId}/history`, {
      params,
    }),
};
