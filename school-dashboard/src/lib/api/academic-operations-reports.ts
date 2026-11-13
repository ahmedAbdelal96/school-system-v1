import httpClient from './http-client';
import type {
  AcademicOperationsOverviewBreakdownResponse,
  AcademicOperationsOverviewDetailsResponse,
  AcademicOperationsOverviewQueryDto,
  AcademicOperationsOverviewResponse,
  AcademicOperationsOverviewTrendResponse,
} from '@/types/academic-operations-reports';

const BASE_URL = '/academic-operations-reports';

export const academicOperationsReportsApi = {
  getOverview: (params: AcademicOperationsOverviewQueryDto) =>
    httpClient.get<AcademicOperationsOverviewResponse>(`${BASE_URL}/overview`, {
      params,
    }),

  getOverviewTrend: (params: AcademicOperationsOverviewQueryDto) =>
    httpClient.get<AcademicOperationsOverviewTrendResponse>(
      `${BASE_URL}/overview/trend`,
      {
        params,
      },
    ),

  getOverviewBreakdown: (params: AcademicOperationsOverviewQueryDto) =>
    httpClient.get<AcademicOperationsOverviewBreakdownResponse>(
      `${BASE_URL}/overview/breakdown`,
      {
        params,
      },
    ),

  getOverviewDetails: (params: AcademicOperationsOverviewQueryDto) =>
    httpClient.get<AcademicOperationsOverviewDetailsResponse>(
      `${BASE_URL}/overview/details`,
      {
        params,
      },
    ),
};
