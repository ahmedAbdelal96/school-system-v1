import httpClient from './http-client';
import type {
  EngagementOverviewBreakdownResponse,
  EngagementOverviewDetailsResponse,
  EngagementOverviewQueryDto,
  EngagementOverviewResponse,
  EngagementOverviewTrendResponse,
} from '@/types/engagement-reports';

const BASE_URL = '/engagement-reports';

export const engagementReportsApi = {
  getOverview: (params: EngagementOverviewQueryDto) =>
    httpClient.get<EngagementOverviewResponse>(`${BASE_URL}/overview`, { params }),

  getOverviewTrend: (params: EngagementOverviewQueryDto) =>
    httpClient.get<EngagementOverviewTrendResponse>(`${BASE_URL}/overview/trend`, {
      params,
    }),

  getOverviewBreakdown: (params: EngagementOverviewQueryDto) =>
    httpClient.get<EngagementOverviewBreakdownResponse>(`${BASE_URL}/overview/breakdown`, {
      params,
    }),

  getOverviewDetails: (params: EngagementOverviewQueryDto) =>
    httpClient.get<EngagementOverviewDetailsResponse>(`${BASE_URL}/overview/details`, {
      params,
    }),
};