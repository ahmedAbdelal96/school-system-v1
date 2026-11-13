import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { rateLimitsApi } from '../rate-limits';
import type { CreateRateLimitDto, QueryRateLimitsDto, UpdateRateLimitDto } from '@/types/rate-limits';

export const rateLimitsKeys = {
  all: ['rate-limits'] as const,
  list: () => [...rateLimitsKeys.all, 'list'] as const,
  listWithFilters: (filters: QueryRateLimitsDto) => [...rateLimitsKeys.list(), filters] as const,
  stats: () => [...rateLimitsKeys.all, 'stats'] as const,
  details: (id: string) => [...rateLimitsKeys.all, 'details', id] as const,
  status: (key: string) => [...rateLimitsKeys.all, 'status', key] as const,
};

export function useRateLimitsList(params?: QueryRateLimitsDto) {
  return useQuery({
    queryKey: rateLimitsKeys.listWithFilters(params || {}),
    queryFn: async () => {
      const response = await rateLimitsApi.getAll(params);
      const payload: any = (response.data as any)?.data ?? response.data;

      return {
        data: Array.isArray(payload?.data) ? payload.data : [],
        meta: payload?.meta || {
          total: 0,
          page: params?.page ?? 1,
          limit: params?.limit ?? 10,
          totalPages: 1,
          hasNextPage: false,
          hasPreviousPage: false,
        },
      };
    },
  });
}

export function useRateLimitsStats() {
  return useQuery({
    queryKey: rateLimitsKeys.stats(),
    queryFn: async () => {
      const response = await rateLimitsApi.getStats();
      return (response.data as any)?.data ?? response.data;
    },
    staleTime: 30_000,
  });
}

export function useRateLimitStatus(key?: string) {
  return useQuery({
    queryKey: rateLimitsKeys.status(key || ''),
    enabled: Boolean(key),
    queryFn: async () => {
      if (!key) return null;
      const response = await rateLimitsApi.getStatus(key);
      return (response.data as any)?.data ?? response.data;
    },
  });
}

export function useCreateRateLimit() {
  const t = useTranslations('rateLimits');
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: CreateRateLimitDto) => rateLimitsApi.create(payload),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: rateLimitsKeys.list() }),
        queryClient.invalidateQueries({ queryKey: rateLimitsKeys.stats() }),
      ]);
      toast.success(t('messages.createSuccess'));
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.message || t('messages.error'));
    },
  });
}

export function useUpdateRateLimit() {
  const t = useTranslations('rateLimits');
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpdateRateLimitDto }) =>
      rateLimitsApi.update(id, payload),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: rateLimitsKeys.list() }),
        queryClient.invalidateQueries({ queryKey: rateLimitsKeys.stats() }),
      ]);
      toast.success(t('messages.updateSuccess'));
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.message || t('messages.error'));
    },
  });
}

export function useDeleteRateLimit() {
  const t = useTranslations('rateLimits');
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => rateLimitsApi.remove(id),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: rateLimitsKeys.list() }),
        queryClient.invalidateQueries({ queryKey: rateLimitsKeys.stats() }),
      ]);
      toast.success(t('messages.deleteSuccess'));
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.message || t('messages.error'));
    },
  });
}
