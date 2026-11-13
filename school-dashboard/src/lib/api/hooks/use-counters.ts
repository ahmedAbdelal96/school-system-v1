import { useQuery } from '@tanstack/react-query';
import { countersApi } from '../counters';

export const countersKeys = {
  all: ['module-counters'] as const,
  summary: (moduleName: string, scope = 'list') =>
    [...countersKeys.all, moduleName, scope] as const,
};

interface UseModuleCountersOptions {
  scope?: string;
  enabled?: boolean;
  refetchIntervalMs?: number;
}

export function useModuleCounters(
  moduleName: string,
  options: UseModuleCountersOptions = {},
) {
  const { scope = 'list', enabled = true, refetchIntervalMs = 30_000 } = options;

  return useQuery({
    queryKey: countersKeys.summary(moduleName, scope),
    queryFn: () => countersApi.getSummary(moduleName, scope).then((res) => res.data),
    enabled: enabled && !!moduleName,
    staleTime: 10_000,
    refetchInterval: refetchIntervalMs,
  });
}

