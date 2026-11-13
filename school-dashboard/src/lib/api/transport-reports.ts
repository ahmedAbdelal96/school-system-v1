import httpClient from './http-client';
import type {
  TransportActionQueueResponse,
  TransportCapacityStressResponse,
  TransportMissingAssignmentResponse,
  TransportOperationalDetailResponse,
  TransportPunctualityIncidentResponse,
  TransportOverviewBreakdownResponse,
  TransportOverviewDetailsResponse,
  TransportOverviewQueryDto,
  TransportOverviewResponse,
  TransportRouteReliabilityResponse,
  TransportOverviewTrendResponse,
} from '@/types/transport-reports';

const BASE_URL = '/transport-reports';

export const transportReportsApi = {
  getOverview: (params: TransportOverviewQueryDto) =>
    httpClient.get<TransportOverviewResponse>(`${BASE_URL}/overview`, { params }),

  getOverviewTrend: (params: TransportOverviewQueryDto) =>
    httpClient.get<TransportOverviewTrendResponse>(`${BASE_URL}/overview/trend`, { params }),

  getOverviewBreakdown: (params: TransportOverviewQueryDto) =>
    httpClient.get<TransportOverviewBreakdownResponse>(`${BASE_URL}/overview/breakdown`, {
      params,
    }),

  getOverviewDetails: (params: TransportOverviewQueryDto) =>
    httpClient.get<TransportOverviewDetailsResponse>(`${BASE_URL}/overview/details`, {
      params,
    }),

  getActionQueue: (params: TransportOverviewQueryDto) =>
    httpClient.get<TransportActionQueueResponse>(`${BASE_URL}/operational/action-queue`, { params }),

  getRouteReliability: (params: TransportOverviewQueryDto) =>
    httpClient.get<TransportRouteReliabilityResponse>(`${BASE_URL}/operational/route-reliability`, {
      params,
    }),

  getCapacityStress: (params: TransportOverviewQueryDto) =>
    httpClient.get<TransportCapacityStressResponse>(`${BASE_URL}/operational/capacity-stress`, {
      params,
    }),

  getMissingAssignments: (params: TransportOverviewQueryDto) =>
    httpClient.get<TransportMissingAssignmentResponse>(`${BASE_URL}/operational/missing-assignments`, {
      params,
    }),

  getPunctualityIncidents: (params: TransportOverviewQueryDto) =>
    httpClient.get<TransportPunctualityIncidentResponse>(
      `${BASE_URL}/operational/punctuality-incidents`,
      { params },
    ),

  getOperationalDetail: (routeId: string, params: TransportOverviewQueryDto) =>
    httpClient.get<TransportOperationalDetailResponse>(`${BASE_URL}/operational/routes/${routeId}`, {
      params,
    }),
};
