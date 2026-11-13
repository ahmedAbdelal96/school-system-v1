import httpClient from './http-client';
import type {
  AuditLogEntity,
  AuditLogListResponse,
  AuditLogSummaryEntity,
  QueryAuditLogsDto,
} from '@/types/audit-logs';

const BASE_URL = '/audit-logs';

export const auditLogsApi = {
  getAll: (params?: QueryAuditLogsDto) =>
    httpClient.get<AuditLogListResponse>(`${BASE_URL}/admin/all`, { params }),

  getById: (id: string) => httpClient.get<AuditLogEntity>(`${BASE_URL}/${id}`),

  getStats: () => httpClient.get<AuditLogSummaryEntity>(`${BASE_URL}/admin/stats/global`),
};
