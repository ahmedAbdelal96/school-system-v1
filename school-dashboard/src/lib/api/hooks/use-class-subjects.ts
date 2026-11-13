/**
 * Class Subjects React Query Hooks
 */

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { classSubjectsApi } from '../class-subjects';
import { toast } from 'sonner';
import { useTranslations } from 'next-intl';
import type { QueryClassSubjectsDto, UpdateClassSubjectDto } from '@/types/class-subjects';

// ============================================================================
// QUERY KEYS
// ============================================================================

export const classSubjectsKeys = {
  all: ['class-subjects'] as const,
  lists: () => [...classSubjectsKeys.all, 'list'] as const,
  list: (filters: QueryClassSubjectsDto) => [...classSubjectsKeys.lists(), filters] as const,
  details: () => [...classSubjectsKeys.all, 'detail'] as const,
  detail: (id: string) => [...classSubjectsKeys.details(), id] as const,
  byClass: (classId: string) => [...classSubjectsKeys.all, 'class', classId] as const,
};

// ============================================================================
// QUERIES
// ============================================================================

export function useClassSubjectList(params?: QueryClassSubjectsDto) {
  return useQuery({
    queryKey: classSubjectsKeys.list(params || {}),
    queryFn: () => classSubjectsApi.getAll(params).then(res => res.data),
  });
}

export function useClassSubject(id: string) {
  return useQuery({
    queryKey: classSubjectsKeys.detail(id),
    queryFn: () => classSubjectsApi.getById(id).then(res => res.data),
    enabled: !!id,
  });
}

export function useClassSubjectsByClass(classId: string) {
  return useQuery({
    queryKey: classSubjectsKeys.byClass(classId),
    queryFn: () => classSubjectsApi.getByClass(classId).then(res => res.data),
    enabled: !!classId,
  });
}

// ============================================================================
// MUTATIONS
// ============================================================================

export function useCreateClassSubject() {
  const queryClient = useQueryClient();
  const t = useTranslations('classSubjects');

  return useMutation({
    mutationFn: classSubjectsApi.create,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: classSubjectsKeys.lists() });
      toast.success(t('messages.createSuccess'));
    },
    onError: (error: any) => {
      // Handle known conflict errors (409)
      if (error.response?.status === 409) {
         toast.error(t('errors.assignmentExists'));
      } else {
         toast.error(error.response?.data?.message || t('messages.createError'));
      }
    },
  });
}

export function useUpdateClassSubject() {
  const queryClient = useQueryClient();
  const t = useTranslations('classSubjects');

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateClassSubjectDto }) =>
      classSubjectsApi.update(id, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: classSubjectsKeys.detail(variables.id) });
      queryClient.invalidateQueries({ queryKey: classSubjectsKeys.lists() });
      toast.success(t('messages.updateSuccess'));
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || t('messages.updateError'));
    },
  });
}

export function useDeleteClassSubject() {
  const queryClient = useQueryClient();
  const t = useTranslations('classSubjects');

  return useMutation({
    mutationFn: classSubjectsApi.delete,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: classSubjectsKeys.lists() });
      toast.success(t('messages.deleteSuccess'));
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || t('messages.deleteError'));
    },
  });
}
