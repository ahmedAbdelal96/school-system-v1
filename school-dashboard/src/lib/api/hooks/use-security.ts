import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { securityApi } from '../security';
import type { QueryLockedUsersDto, QuerySecurityFailedLoginsDto } from '@/types/security';

export const securityKeys = {
  all: ['security'] as const,
  overview: () => [...securityKeys.all, 'overview'] as const,
  failedLogins: () => [...securityKeys.all, 'failed-logins'] as const,
  failedLoginsList: (filters: QuerySecurityFailedLoginsDto) =>
    [...securityKeys.failedLogins(), filters] as const,
  lockedUsers: () => [...securityKeys.all, 'locked-users'] as const,
  lockedUsersList: (filters: QueryLockedUsersDto) => [...securityKeys.lockedUsers(), filters] as const,
};

export function useSecurityOverview() {
  return useQuery({
    queryKey: securityKeys.overview(),
    queryFn: async () => {
      const response = await securityApi.getOverview();
      return (response.data as any)?.data ?? response.data;
    },
    staleTime: 30_000,
  });
}

export function useSecurityFailedLogins(params?: QuerySecurityFailedLoginsDto) {
  return useQuery({
    queryKey: securityKeys.failedLoginsList(params || {}),
    queryFn: async () => {
      const response = await securityApi.getFailedLogins(params);
      const payload: any = (response.data as any)?.data ?? response.data;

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

export function useLockedUsers(params?: QueryLockedUsersDto) {
  return useQuery({
    queryKey: securityKeys.lockedUsersList(params || {}),
    queryFn: async () => {
      const response = await securityApi.getLockedUsers(params);
      const payload: any = (response.data as any)?.data ?? response.data;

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

export function useUnlockUser() {
  const t = useTranslations('security');
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (userId: string) => securityApi.unlockUser(userId),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: securityKeys.overview() }),
        queryClient.invalidateQueries({ queryKey: securityKeys.lockedUsers() }),
      ]);
      toast.success(t('messages.unlockSuccess'));
    },
    onError: (error: any) => {
      toast.error(error?.response?.data?.message || t('messages.error'));
    },
  });
}
