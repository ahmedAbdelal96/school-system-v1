/**
 * Roles React Query Hooks
 */

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { rolesApi } from '../roles';
import { toast } from 'sonner';
import { useTranslations } from 'next-intl';
import type { CreateRoleDto, UpdateRoleDto, QueryRolesDto } from '@/types/roles';

// Query Keys
export const rolesKeys = {
  all: ['roles'] as const,
  lists: () => [...rolesKeys.all, 'list'] as const,
  list: (filters: QueryRolesDto) => [...rolesKeys.lists(), filters] as const,
  details: () => [...rolesKeys.all, 'detail'] as const,
  detail: (id: string) => [...rolesKeys.details(), id] as const,
};

// ============================================================================
// QUERIES
// ============================================================================

export function useRoleList(params?: QueryRolesDto) {
  return useQuery({
    queryKey: rolesKeys.list(params || {}),
    queryFn: () => rolesApi.getAll(params).then((res) => res.data),
  });
}

export function useRole(id: string) {
  return useQuery({
    queryKey: rolesKeys.detail(id),
    queryFn: () => rolesApi.getById(id).then((res) => res.data),
    enabled: !!id,
  });
}

// ============================================================================
// MUTATIONS
// ============================================================================

export function useCreateRole() {
  const queryClient = useQueryClient();
  const t = useTranslations('roles');

  return useMutation({
    mutationFn: (data: CreateRoleDto) => rolesApi.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: rolesKeys.lists() });
      toast.success(t('messages.created'));
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || t('messages.error'));
    },
  });
}

export function useUpdateRole() {
  const queryClient = useQueryClient();
  const t = useTranslations('roles');

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateRoleDto }) =>
      rolesApi.update(id, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: rolesKeys.detail(variables.id) });
      queryClient.invalidateQueries({ queryKey: rolesKeys.lists() });
      toast.success(t('messages.updated'));
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || t('messages.error'));
    },
  });
}

export function useDeleteRole() {
  const queryClient = useQueryClient();
  const t = useTranslations('roles');

  return useMutation({
    mutationFn: (id: string) => rolesApi.delete(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: rolesKeys.lists() });
      toast.success(t('messages.deleted'));
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || t('messages.error'));
    },
  });
}
