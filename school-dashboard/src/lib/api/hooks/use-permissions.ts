/**
 * Permissions React Query Hooks
 */

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { permissionsApi } from '../permissions';
import { toast } from 'sonner';
import { useTranslations } from 'next-intl';
import type { CreatePermissionDto, UpdatePermissionDto, QueryPermissionsDto } from '@/types/permissions';

// Query Keys
export const permissionsKeys = {
  all: ['permissions'] as const,
  lists: () => [...permissionsKeys.all, 'list'] as const,
  list: (filters: QueryPermissionsDto) => [...permissionsKeys.lists(), filters] as const,
  details: () => [...permissionsKeys.all, 'detail'] as const,
  detail: (id: string) => [...permissionsKeys.details(), id] as const,
};

// ============================================================================
// QUERIES
// ============================================================================

export function usePermissionList(params?: QueryPermissionsDto) {
  return useQuery({
    queryKey: permissionsKeys.list(params || {}),
    queryFn: () => permissionsApi.getAll(params).then((res) => res.data),
  });
}

export function usePermission(id: string) {
  return useQuery({
    queryKey: permissionsKeys.detail(id),
    queryFn: () => permissionsApi.getById(id).then((res) => res.data),
    enabled: !!id,
  });
}

// ============================================================================
// MUTATIONS
// ============================================================================

export function useCreatePermission() {
  const queryClient = useQueryClient();
  const t = useTranslations('permissions');

  return useMutation({
    mutationFn: (data: CreatePermissionDto) => permissionsApi.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: permissionsKeys.lists() });
      toast.success(t('messages.created'));
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || t('messages.error'));
    },
  });
}

export function useUpdatePermission() {
  const queryClient = useQueryClient();
  const t = useTranslations('permissions');

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdatePermissionDto }) =>
      permissionsApi.update(id, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: permissionsKeys.detail(variables.id) });
      queryClient.invalidateQueries({ queryKey: permissionsKeys.lists() });
      toast.success(t('messages.updated'));
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || t('messages.error'));
    },
  });
}

export function useDeletePermission() {
  const queryClient = useQueryClient();
  const t = useTranslations('permissions');

  return useMutation({
    mutationFn: (id: string) => permissionsApi.delete(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: permissionsKeys.lists() });
      toast.success(t('messages.deleted'));
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || t('messages.error'));
    },
  });
}
