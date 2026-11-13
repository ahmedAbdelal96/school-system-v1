import httpClient from './http-client';
import type {
  FinanceAgingResponse,
  FinanceAgingTrendResponse,
  FinanceBreakdownResponse,
  FinanceImpactSummaryResponse,
  FinanceLifecycleTrendResponse,
  FinanceOperationsResponse,
  FinanceOverdueFollowUpResponse,
  FinanceOverdueSnapshotResponse,
  FinanceOverviewQueryDto,
  FinanceOverviewResponse,
  FinanceTrendResponse,
} from '@/types/finance-reports';

const BASE_URL = '/finance-reports';

export const financeReportsApi = {
  getOverview: (params: FinanceOverviewQueryDto) =>
    httpClient.get<FinanceOverviewResponse>(`${BASE_URL}/overview`, { params }),

  getTrend: (params: FinanceOverviewQueryDto) =>
    httpClient.get<FinanceTrendResponse>(`${BASE_URL}/overview/trend`, { params }),

  getBreakdown: (params: FinanceOverviewQueryDto) =>
    httpClient.get<FinanceBreakdownResponse>(`${BASE_URL}/overview/breakdown`, { params }),

  getOverdueSnapshot: (params: FinanceOverviewQueryDto) =>
    httpClient.get<FinanceOverdueSnapshotResponse>(`${BASE_URL}/overview/overdue`, { params }),

  getAgingBuckets: (params: FinanceOverviewQueryDto) =>
    httpClient.get<FinanceAgingResponse>(`${BASE_URL}/receivables/aging`, { params }),

  getAgingTrend: (params: FinanceOverviewQueryDto) =>
    httpClient.get<FinanceAgingTrendResponse>(`${BASE_URL}/receivables/aging-trend`, { params }),

  getOverdueFollowUp: (params: FinanceOverviewQueryDto) =>
    httpClient.get<FinanceOverdueFollowUpResponse>(`${BASE_URL}/receivables/follow-up`, { params }),

  getLifecycleTrend: (params: FinanceOverviewQueryDto) =>
    httpClient.get<FinanceLifecycleTrendResponse>(`${BASE_URL}/lifecycle/trend`, { params }),

  getImpactSummary: (params: FinanceOverviewQueryDto) =>
    httpClient.get<FinanceImpactSummaryResponse>(`${BASE_URL}/impact/summary`, { params }),

  getOperationsPerformance: (params: FinanceOverviewQueryDto) =>
    httpClient.get<FinanceOperationsResponse>(`${BASE_URL}/operations/performance`, { params }),
};
