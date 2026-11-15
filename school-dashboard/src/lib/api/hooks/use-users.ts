/**
 * Users React Query Hooks
 */

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { usersApi } from '../users';
import { toast } from 'sonner';
import { useTranslations } from 'next-intl';
import type {
  CreateUserDto,
  UpdateUserDto,
  QueryUsersDto,
  AssignRoleDto,
  AssignPermissionsDto,
  ChangePasswordDto,
} from '@/types/users';

// Query Keys
export const usersKeys = {
  all: ['users'] as const,
  lists: () => [...usersKeys.all, 'list'] as const,
  list: (filters: QueryUsersDto) => [...usersKeys.lists(), filters] as const,
  details: () => [...usersKeys.all, 'detail'] as const,
  detail: (id: string) => [...usersKeys.details(), id] as const,
  stats: () => [...usersKeys.all, 'stats'] as const,
};

// ============================================================================
// QUERIES
// ============================================================================

export function useUserList(params?: QueryUsersDto) {
  return useQuery({
    queryKey: usersKeys.list(params || {}),
    queryFn: () => usersApi.getAll(params).then((res) => res.data),
  });
}

export function useUser(id: string) {
  return useQuery({
    queryKey: usersKeys.detail(id),
    queryFn: () => usersApi.getById(id).then((res) => res.data.data),
    enabled: !!id,
  });
}

export function useUserStats() {
  return useQuery({
    queryKey: usersKeys.stats(),
    queryFn: () => usersApi.getStats().then((res) => res.data),
  });
}

// ============================================================================
// MUTATIONS
// ============================================================================

export function useCreateUser() {
  const queryClient = useQueryClient();
  const t = useTranslations('users');

  return useMutation({
    mutationFn: (data: CreateUserDto) => usersApi.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: usersKeys.lists() });
      toast.success(t('messages.created'));
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || t('messages.error'));
    },
  });
}

export function useUpdateUser() {
  const queryClient = useQueryClient();
  const t = useTranslations('users');

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateUserDto }) =>
      usersApi.update(id, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: usersKeys.detail(variables.id) });
      queryClient.invalidateQueries({ queryKey: usersKeys.lists() });
      toast.success(t('messages.updated'));
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || t('messages.error'));
    },
  });
}

export function useDeleteUser() {
  const queryClient = useQueryClient();
  const t = useTranslations('users');

  return useMutation({
    mutationFn: (id: string) => usersApi.delete(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: usersKeys.lists() });
      toast.success(t('messages.deleted'));
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || t('messages.error'));
    },
  });
}

export function useRestoreUser() {
  const queryClient = useQueryClient();
  const t = useTranslations('users');

  return useMutation({
    mutationFn: (id: string) => usersApi.restore(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: usersKeys.lists() });
      toast.success(t('messages.restored'));
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || t('messages.error'));
    },
  });
}

export function useAssignRole() {
  const queryClient = useQueryClient();
  const t = useTranslations('users');

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: AssignRoleDto }) =>
      usersApi.assignRole(id, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: usersKeys.detail(variables.id) });
      queryClient.invalidateQueries({ queryKey: usersKeys.lists() });
      toast.success(t('messages.roleAssigned'));
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || t('messages.error'));
    },
  });
}

export function useAssignPermissions() {
  const queryClient = useQueryClient();
  const t = useTranslations('users');

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: AssignPermissionsDto }) =>
      usersApi.assignPermissions(id, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: usersKeys.detail(variables.id) });
      toast.success(t('messages.permissionsAssigned'));
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || t('messages.error'));
    },
  });
}

export function useChangeMyPassword() {
  return useMutation({
    mutationFn: (data: ChangePasswordDto) =>
      usersApi.changeMyPassword(
        data.currentPassword,
        data.newPassword,
        data.confirmPassword,
      ),
  });
}

export function useResetPassword() {
  const t = useTranslations('users');

  return useMutation({
    mutationFn: ({ id, newPassword }: { id: string; newPassword: string }) =>
      usersApi.resetPassword(id, newPassword),
    onSuccess: () => {
      toast.success(t('messages.passwordReset'));
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || t('messages.error'));
    },
  });
}
