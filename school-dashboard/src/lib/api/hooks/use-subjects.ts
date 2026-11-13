/**
 * Subjects React Query Hooks
 * synchronized state management for subjects
 */

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { subjectsApi } from '../subjects';
import { toast } from 'sonner';
import { useTranslations } from 'next-intl';
import type { QuerySubjectsDto, CreateSubjectDto, UpdateSubjectDto } from '@/types/subjects';

// ============================================================================
// QUERY KEYS
// ============================================================================

export const subjectsKeys = {
  all: ['subjects'] as const,
  lists: () => [...subjectsKeys.all, 'list'] as const,
  list: (filters: QuerySubjectsDto) => [...subjectsKeys.lists(), filters] as const,
  details: () => [...subjectsKeys.all, 'detail'] as const,
  detail: (id: string) => [...subjectsKeys.details(), id] as const,
};

interface SubjectQueryOptions {
  enabled?: boolean;
}

// ============================================================================
// QUERIES
// ============================================================================

export function useSubjectList(params?: QuerySubjectsDto, options: SubjectQueryOptions = {}) {
  return useQuery({
    queryKey: subjectsKeys.list(params || {}),
    queryFn: () => subjectsApi.getAll(params).then(res => res.data),
    enabled: options.enabled ?? true,
  });
}

// Backward-compatible alias used by older pages.
export function useSubjectsList(params?: QuerySubjectsDto) {
  return useSubjectList(params);
}

export function useSubject(id: string) {
  return useQuery({
    queryKey: subjectsKeys.detail(id),
    queryFn: () => subjectsApi.getById(id).then(res => res.data),
    enabled: !!id,
  });
}

// ============================================================================
// MUTATIONS
// ============================================================================

export function useCreateSubject() {
  const queryClient = useQueryClient();
  const t = useTranslations('subjects');

  return useMutation({
    mutationFn: subjectsApi.create,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: subjectsKeys.lists() });
      toast.success(t('messages.createSuccess'));
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || t('messages.createError'));
    },
  });
}

export function useUpdateSubject() {
  const queryClient = useQueryClient();
  const t = useTranslations('subjects');

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateSubjectDto }) =>
      subjectsApi.update(id, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: subjectsKeys.detail(variables.id) });
      queryClient.invalidateQueries({ queryKey: subjectsKeys.lists() });
      toast.success(t('messages.updateSuccess'));
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || t('messages.updateError'));
    },
  });
}

export function useDeleteSubject() {
  const queryClient = useQueryClient();
  const t = useTranslations('subjects');

  return useMutation({
    mutationFn: subjectsApi.delete,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: subjectsKeys.lists() });
      toast.success(t('messages.deleteSuccess'));
    },
    onError: (error: any) => {
      if (error.response?.status === 400) {
        toast.error(t('errors.cannotDeleteInUse'));
      } else {
        toast.error(error.response?.data?.message || t('messages.deleteError'));
      }
    },
  });
}

export function useRestoreSubject() {
  const queryClient = useQueryClient();
  const t = useTranslations('subjects');

  return useMutation({
    mutationFn: subjectsApi.restore,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: subjectsKeys.lists() });
      toast.success(t('messages.restoreSuccess'));
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || t('messages.restoreError'));
    },
  });
}
