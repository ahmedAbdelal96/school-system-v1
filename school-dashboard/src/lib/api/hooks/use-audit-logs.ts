import { useQuery } from '@tanstack/react-query';
import { auditLogsApi } from '../audit-logs';
import type { QueryAuditLogsDto } from '@/types/audit-logs';

export const auditLogsKeys = {
  all: ['audit-logs'] as const,
  lists: () => [...auditLogsKeys.all, 'list'] as const,
  list: (filters: QueryAuditLogsDto) => [...auditLogsKeys.lists(), filters] as const,
  details: () => [...auditLogsKeys.all, 'detail'] as const,
  detail: (id: string) => [...auditLogsKeys.details(), id] as const,
  stats: () => [...auditLogsKeys.all, 'stats'] as const,
};

export function useAuditLogsList(params?: QueryAuditLogsDto) {
  return useQuery({
    queryKey: auditLogsKeys.list(params || {}),
    queryFn: async () => {
      const response = await auditLogsApi.getAll(params);
      const payload: any = (response?.data as any)?.data ?? response?.data;

      return {
        data: Array.isArray(payload?.data) ? payload.data : [],
        page: Number(payload?.page ?? params?.page ?? 1),
        limit: Number(payload?.limit ?? params?.limit ?? 10),
        totalPages: Number(payload?.totalPages ?? 1),
        totalItems: Number(payload?.totalItems ?? 0),
      };
    },
  });
}

export function useAuditLogDetails(id?: string) {
  return useQuery({
    queryKey: auditLogsKeys.detail(id || ''),
    queryFn: async () => {
      if (!id) return null;
      const response = await auditLogsApi.getById(id);
      return (response?.data as any)?.data ?? response?.data;
    },
    enabled: !!id,
  });
}

export function useAuditLogsStats() {
  return useQuery({
    queryKey: auditLogsKeys.stats(),
    queryFn: async () => {
      const response = await auditLogsApi.getStats();
      return (response?.data as any)?.data ?? response?.data;
    },
    staleTime: 60_000,
  });
}
