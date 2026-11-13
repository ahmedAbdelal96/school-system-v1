import httpClient from './http-client';
import type {
  LibraryOverviewBreakdownResponse,
  LibraryOverviewDetailsResponse,
  LibraryOverviewResponse,
  LibraryOverviewTrendResponse,
  QueryLibraryOverviewDto,
} from '@/types/library-reports';

const BASE_URL = '/library-reports';

export const libraryReportsApi = {
  getOverview: (params: QueryLibraryOverviewDto) =>
    httpClient.get<LibraryOverviewResponse>(`${BASE_URL}/overview`, { params }),

  getOverviewTrend: (params: QueryLibraryOverviewDto) =>
    httpClient.get<LibraryOverviewTrendResponse>(`${BASE_URL}/overview/trend`, {
      params,
    }),

  getOverviewBreakdown: (params: QueryLibraryOverviewDto) =>
    httpClient.get<LibraryOverviewBreakdownResponse>(`${BASE_URL}/overview/breakdown`, {
      params,
    }),

  getOverviewDetails: (params: QueryLibraryOverviewDto) =>
    httpClient.get<LibraryOverviewDetailsResponse>(`${BASE_URL}/overview/details`, {
      params,
    }),
};
