import httpClient from './http-client';
import type {
  SecurityComplianceActionQueueResponse,
  SecurityComplianceActorDrilldownResponse,
  SecurityComplianceBreakdownResponse,
  SecurityComplianceDetailsResponse,
  SecurityComplianceFollowUpResponse,
  SecurityComplianceIpDrilldownResponse,
  SecurityComplianceOperationalDetailResponse,
  SecurityComplianceOverviewQueryDto,
  SecurityComplianceOverviewResponse,
  SecurityComplianceRecurrenceResponse,
  SecurityComplianceTrendResponse,
} from '@/types/security-compliance-reports';

const BASE_URL = '/security-compliance-reports';

export const securityComplianceReportsApi = {
  getOverview: (params: SecurityComplianceOverviewQueryDto) =>
    httpClient.get<SecurityComplianceOverviewResponse>(`${BASE_URL}/overview`, { params }),

  getOverviewTrend: (params: SecurityComplianceOverviewQueryDto) =>
    httpClient.get<SecurityComplianceTrendResponse>(`${BASE_URL}/overview/trend`, { params }),

  getOverviewBreakdown: (params: SecurityComplianceOverviewQueryDto) =>
    httpClient.get<SecurityComplianceBreakdownResponse>(`${BASE_URL}/overview/breakdown`, {
      params,
    }),

  getOverviewDetails: (params: SecurityComplianceOverviewQueryDto) =>
    httpClient.get<SecurityComplianceDetailsResponse>(`${BASE_URL}/overview/details`, {
      params,
    }),

  getActionQueue: (params: SecurityComplianceOverviewQueryDto) =>
    httpClient.get<SecurityComplianceActionQueueResponse>(`${BASE_URL}/operational/action-queue`, {
      params,
    }),

  getActorInvestigations: (params: SecurityComplianceOverviewQueryDto) =>
    httpClient.get<SecurityComplianceActorDrilldownResponse>(
      `${BASE_URL}/operational/investigations/actors`,
      { params },
    ),

  getIpInvestigations: (params: SecurityComplianceOverviewQueryDto) =>
    httpClient.get<SecurityComplianceIpDrilldownResponse>(
      `${BASE_URL}/operational/investigations/ips`,
      { params },
    ),

  getPolicyRecurrence: (params: SecurityComplianceOverviewQueryDto) =>
    httpClient.get<SecurityComplianceRecurrenceResponse>(
      `${BASE_URL}/operational/policy-recurrence`,
      { params },
    ),

  getSuspiciousActorsFollowUp: (params: SecurityComplianceOverviewQueryDto) =>
    httpClient.get<SecurityComplianceFollowUpResponse>(
      `${BASE_URL}/operational/follow-up/suspicious-actors`,
      { params },
    ),

  getSuspiciousIpsFollowUp: (params: SecurityComplianceOverviewQueryDto) =>
    httpClient.get<SecurityComplianceFollowUpResponse>(
      `${BASE_URL}/operational/follow-up/suspicious-ips`,
      { params },
    ),

  getActorDetail: (actorId: string, params: SecurityComplianceOverviewQueryDto) =>
    httpClient.get<SecurityComplianceOperationalDetailResponse>(
      `${BASE_URL}/operational/actors/${actorId}`,
      { params },
    ),

  getIpDetail: (sourceIp: string, params: SecurityComplianceOverviewQueryDto) =>
    httpClient.get<SecurityComplianceOperationalDetailResponse>(
      `${BASE_URL}/operational/ips/${encodeURIComponent(sourceIp)}`,
      { params },
    ),
};
