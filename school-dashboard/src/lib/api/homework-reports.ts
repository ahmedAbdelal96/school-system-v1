import httpClient from './http-client';
import type {
  HomeworkAssignmentBacklogResponse,
  HomeworkGradingBacklogResponse,
  HomeworkOverviewAssignmentsResponse,
  HomeworkOverviewBreakdownResponse,
  HomeworkOverviewQueryDto,
  HomeworkOverviewResponse,
  HomeworkRiskFollowUpResponse,
  HomeworkStudentDetailResponse,
  HomeworkStudentSummaryResponse,
  HomeworkTeacherDrilldownResponse,
  HomeworkOverviewTrendResponse,
} from '@/types/homework-reports';

const BASE_URL = '/homework-reports';

export const homeworkReportsApi = {
  getOverview: (params: HomeworkOverviewQueryDto) =>
    httpClient.get<HomeworkOverviewResponse>(`${BASE_URL}/overview`, { params }),

  getOverviewTrend: (params: HomeworkOverviewQueryDto) =>
    httpClient.get<HomeworkOverviewTrendResponse>(`${BASE_URL}/overview/trend`, { params }),

  getOverviewBreakdown: (params: HomeworkOverviewQueryDto) =>
    httpClient.get<HomeworkOverviewBreakdownResponse>(`${BASE_URL}/overview/breakdown`, {
      params,
    }),

  getOverviewAssignments: (params: HomeworkOverviewQueryDto) =>
    httpClient.get<HomeworkOverviewAssignmentsResponse>(`${BASE_URL}/overview/assignments`, {
      params,
    }),

  getGradingBacklog: (params: HomeworkOverviewQueryDto) =>
    httpClient.get<HomeworkGradingBacklogResponse>(`${BASE_URL}/operational/grading-backlog`, {
      params,
    }),

  getAssignmentBacklog: (params: HomeworkOverviewQueryDto) =>
    httpClient.get<HomeworkAssignmentBacklogResponse>(
      `${BASE_URL}/operational/assignment-backlog`,
      { params },
    ),

  getTeacherDrilldown: (params: HomeworkOverviewQueryDto) =>
    httpClient.get<HomeworkTeacherDrilldownResponse>(
      `${BASE_URL}/operational/teacher-drilldown`,
      { params },
    ),

  getStudentSummary: (params: HomeworkOverviewQueryDto) =>
    httpClient.get<HomeworkStudentSummaryResponse>(`${BASE_URL}/operational/students`, {
      params,
    }),

  getStudentDetail: (studentId: string, params: HomeworkOverviewQueryDto) =>
    httpClient.get<HomeworkStudentDetailResponse>(
      `${BASE_URL}/operational/students/${studentId}`,
      { params },
    ),

  getRiskFollowUp: (params: HomeworkOverviewQueryDto) =>
    httpClient.get<HomeworkRiskFollowUpResponse>(`${BASE_URL}/operational/risk-follow-up`, {
      params,
    }),
};
