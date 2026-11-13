import httpClient from './http-client';
import type {
  CreateRateLimitDto,
  PaginatedRateLimitsResponse,
  QueryRateLimitsDto,
  RateLimitEntity,
  RateLimitStatsEntity,
  RateLimitStatusEntity,
  UpdateRateLimitDto,
} from '@/types/rate-limits';

const BASE_URL = '/rate-limits';

export const rateLimitsApi = {
  getAll: (params?: QueryRateLimitsDto) =>
    httpClient.get<PaginatedRateLimitsResponse>(BASE_URL, { params }),

  getById: (id: string) => httpClient.get<RateLimitEntity>(`${BASE_URL}/${id}`),

  getStatus: (key: string) =>
    httpClient.get<RateLimitStatusEntity | null>(`${BASE_URL}/status/${encodeURIComponent(key)}`),

  getStats: () => httpClient.get<RateLimitStatsEntity>(`${BASE_URL}/stats/overview`),

  create: (payload: CreateRateLimitDto) => httpClient.post<RateLimitEntity>(BASE_URL, payload),

  update: (id: string, payload: UpdateRateLimitDto) =>
    httpClient.patch<RateLimitEntity>(`${BASE_URL}/${id}`, payload),

  remove: (id: string) => httpClient.delete<{ message: string }>(`${BASE_URL}/${id}`),
};
