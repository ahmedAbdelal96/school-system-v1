/**
 * Operational Governance Hooks
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { governanceApi } from '../governance';
import type { RecordOperationalEventDto } from '@/types/governance';
import { toast } from 'sonner';

export const governanceKeys = {
  all: ['governance'] as const,
  events: (filters?: Record<string, any>) => ['governance', 'events', filters] as const,
  sla: ['governance', 'sla'] as const,
  decisions: (entityId?: string) => ['governance', 'decisions', entityId] as const,
  reports: ['governance', 'reports'] as const,
  search: (q: string) => ['governance', 'search', q] as const,
  history: (id: string) => ['governance', 'history', id] as const,
};

export function useGovernanceEvents(filters?: { entityType?: string; entityId?: string; eventType?: string }) {
  return useQuery({
    queryKey: governanceKeys.events(filters),
    queryFn: () => governanceApi.getEvents(filters).then((res) => res.data),
    staleTime: 30 * 1000,
  });
}

export function useSLAReport() {
  return useQuery({
    queryKey: governanceKeys.sla,
    queryFn: () => governanceApi.getSLAReport().then((res) => res.data),
    staleTime: 60 * 1000,
  });
}

export function useDecisionContexts(entityId?: string) {
  return useQuery({
    queryKey: governanceKeys.decisions(entityId),
    queryFn: () => governanceApi.getDecisions(entityId).then((res) => res.data),
    staleTime: 60 * 1000,
  });
}

export function useGovernanceReports() {
  return useQuery({
    queryKey: governanceKeys.reports,
    queryFn: () => governanceApi.getReports().then((res) => res.data),
    staleTime: 60 * 1000,
  });
}

export function useAuditSearch(query: string) {
  return useQuery({
    queryKey: governanceKeys.search(query),
    queryFn: () => governanceApi.searchAudit(query).then((res) => res.data),
    enabled: Boolean(query && query.trim().length > 1),
    staleTime: 15 * 1000,
  });
}

export function useEntityHistory(id: string) {
  return useQuery({
    queryKey: governanceKeys.history(id),
    queryFn: () => governanceApi.getEntityHistory(id).then((res) => res.data),
    enabled: Boolean(id),
    staleTime: 30 * 1000,
  });
}

export function useRecordGovernanceEvent() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: RecordOperationalEventDto) => governanceApi.recordEvent(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: governanceKeys.all });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      toast.success('Governance event logged to ledger');
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || 'Failed to record governance event');
    },
  });
}
