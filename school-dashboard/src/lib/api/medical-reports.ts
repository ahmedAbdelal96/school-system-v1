import httpClient from './http-client';
import type {
  MedicalActionQueueResponse,
  MedicalConditionFollowUpResponse,
  MedicalHighRiskStudentsResponse,
  MedicalOverviewBreakdownResponse,
  MedicalOverviewDetailsResponse,
  MedicalOverviewQueryDto,
  MedicalOverviewResponse,
  MedicalOperationalStudentDetailResponse,
  MedicalRecurringIncidentResponse,
  MedicalSeverityTrendResponse,
  MedicalOverviewTrendResponse,
} from '@/types/medical-reports';

const BASE_URL = '/medical-reports';

export const medicalReportsApi = {
  getOverview: (params: MedicalOverviewQueryDto) =>
    httpClient.get<MedicalOverviewResponse>(`${BASE_URL}/overview`, { params }),

  getOverviewTrend: (params: MedicalOverviewQueryDto) =>
    httpClient.get<MedicalOverviewTrendResponse>(`${BASE_URL}/overview/trend`, { params }),

  getOverviewBreakdown: (params: MedicalOverviewQueryDto) =>
    httpClient.get<MedicalOverviewBreakdownResponse>(`${BASE_URL}/overview/breakdown`, {
      params,
    }),

  getOverviewDetails: (params: MedicalOverviewQueryDto) =>
    httpClient.get<MedicalOverviewDetailsResponse>(`${BASE_URL}/overview/details`, {
      params,
    }),

  getActionQueue: (params: MedicalOverviewQueryDto) =>
    httpClient.get<MedicalActionQueueResponse>(`${BASE_URL}/operational/action-queue`, {
      params,
    }),

  getHighRiskStudents: (params: MedicalOverviewQueryDto) =>
    httpClient.get<MedicalHighRiskStudentsResponse>(
      `${BASE_URL}/operational/high-risk-students`,
      { params },
    ),

  getConditionFollowUp: (params: MedicalOverviewQueryDto) =>
    httpClient.get<MedicalConditionFollowUpResponse>(
      `${BASE_URL}/operational/follow-up/medication-chronic`,
      { params },
    ),

  getRecurringIncidentFollowUp: (params: MedicalOverviewQueryDto) =>
    httpClient.get<MedicalRecurringIncidentResponse>(
      `${BASE_URL}/operational/follow-up/recurring-incidents`,
      { params },
    ),

  getSeverityTrend: (params: MedicalOverviewQueryDto) =>
    httpClient.get<MedicalSeverityTrendResponse>(`${BASE_URL}/operational/severity-trend`, {
      params,
    }),

  getOperationalStudentDetail: (studentId: string, params: MedicalOverviewQueryDto) =>
    httpClient.get<MedicalOperationalStudentDetailResponse>(
      `${BASE_URL}/operational/students/${studentId}`,
      { params },
    ),
};
