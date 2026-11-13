import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { teachersApi } from '../teachers';
import { toast } from 'sonner';
import { useTranslations } from 'next-intl';
import type { TeacherQueryDto, CreateTeacherWithUserDto, UpdateTeacherDto } from '@/types/teachers';

interface MutationToastOptions {
  suppressSuccessToast?: boolean;
  suppressErrorToast?: boolean;
}

// Query Keys
export const teachersKeys = {
  all: ['teachers'] as const,
  lists: () => [...teachersKeys.all, 'list'] as const,
  list: (filters: TeacherQueryDto) => [...teachersKeys.lists(), filters] as const,
  details: () => [...teachersKeys.all, 'detail'] as const,
  detail: (id: string) => [...teachersKeys.details(), id] as const,
};

// ============================================================================
// QUERIES
// ============================================================================

export function useTeacherList(params?: TeacherQueryDto) {
  return useQuery({
    queryKey: teachersKeys.list(params || {}),
    queryFn: () => teachersApi.getAll(params).then(res => res.data),
  });
}

// Backward-compatible alias used by older pages.
export function useTeachers(params?: TeacherQueryDto) {
  return useTeacherList(params);
}

export function useTeacher(id: string) {
  return useQuery({
    queryKey: teachersKeys.detail(id),
    queryFn: () => teachersApi.getById(id).then(res => res.data.data),
    enabled: !!id,
  });
}

// ============================================================================
// MUTATIONS
// ============================================================================

export function useCreateTeacher(options: MutationToastOptions = {}) {
  const queryClient = useQueryClient();
  const t = useTranslations('teachers');

  return useMutation({
    mutationFn: (data: CreateTeacherWithUserDto) => teachersApi.createWithUser(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: teachersKeys.lists() });
      if (!options.suppressSuccessToast) {
        toast.success(t('messages.createSuccess'));
      }
    },
    onError: (error: any) => {
      if (!options.suppressErrorToast) {
        toast.error(error.response?.data?.message || t('messages.createError'));
      }
    },
  });
}

export function useUpdateTeacher(options: MutationToastOptions = {}) {
  const queryClient = useQueryClient();
  const t = useTranslations('teachers');

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateTeacherDto }) =>
      teachersApi.update(id, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: teachersKeys.detail(variables.id) });
      queryClient.invalidateQueries({ queryKey: teachersKeys.lists() });
      if (!options.suppressSuccessToast) {
        toast.success(t('messages.updateSuccess'));
      }
    },
    onError: (error: any) => {
      if (!options.suppressErrorToast) {
        toast.error(error.response?.data?.message || t('messages.updateError'));
      }
    },
  });
}

export function useDeleteTeacher() {
  const queryClient = useQueryClient();
  const t = useTranslations('teachers');

  return useMutation({
    mutationFn: (id: string) => teachersApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: teachersKeys.lists() });
      toast.success(t('messages.deleteSuccess'));
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || t('messages.deleteError'));
    },
  });
}
